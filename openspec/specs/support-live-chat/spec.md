# support-live-chat Specification

## Purpose
Lets a member talk to the support team from inside the app. The team answers from a Telegram group, and the answers appear in the app as they arrive.

## Requirements

### Requirement: The chat is available only when the support bridge is configured

The chat SHALL be available when the API has both a support bot token and a support group id. Without either, `GET /api/support/contacts` SHALL report `chat: false`, `GET /api/support/chat` SHALL answer 503, a sent message SHALL be refused as `unavailable`, and the help dialog SHALL show only the feedback form. The chat SHALL be open to every member of an organization whatever the role, and SHALL NOT be open to the platform administrator.

#### Scenario: Bridge configured
- **WHEN** a member opens the help dialog and both settings are present
- **THEN** `GET /api/support/contacts` reports `chat: true` and the dialog offers the chat

#### Scenario: Bridge not configured
- **WHEN** the token or the group id is missing
- **THEN** `GET /api/support/contacts` reports `chat: false`, the history request answers 503 and a sent message is refused as `unavailable`

#### Scenario: Platform administrator
- **WHEN** the platform administrator asks for the history or sends a message
- **THEN** the history answers 403 and the message is refused as `forbidden`

### Requirement: A member sends messages over the realtime connection

A member SHALL send a message as a `support.send` frame on the realtime connection, carrying a client-chosen `id` and a text of 1 to 2000 characters after trimming. The server SHALL store the message and answer on the same connection with a `support.sent` frame that repeats the `id` and carries the stored message. Sending the same `id` again SHALL NOT store a second message and SHALL get the same `support.sent` answer. The server SHALL refuse a message with a `support.refused` frame that repeats the `id` and names the reason `invalid`, `rate_limited`, `unavailable` or `forbidden`, and SHALL store nothing. A member SHALL have at most one conversation. The message SHALL be stored under the member of the connection, never under an id taken from the frame. A frame of another kind, malformed, or over 16 KB SHALL NOT affect the chat.

#### Scenario: First message
- **WHEN** a member with no conversation sends `support.send` with the text "Не грузятся лиды"
- **THEN** a conversation is created, the message is stored and the member gets `support.sent` with the same `id`

#### Scenario: Repeated id
- **WHEN** the same `id` is sent twice, as after a reconnect
- **THEN** one message is stored and both frames get the same answer

#### Scenario: Empty text
- **WHEN** the text holds only spaces
- **THEN** the member gets `support.refused` with the reason `invalid` and nothing is stored

#### Scenario: Too long text
- **WHEN** the text holds 2001 characters
- **THEN** the member gets `support.refused` with the reason `invalid` and nothing is stored

#### Scenario: Another member's conversation
- **WHEN** a frame names a conversation id of someone else
- **THEN** the id is ignored and the message goes to the sender's own conversation

### Requirement: A member attaches a file to a message

A member SHALL be able to attach one file of at most 3 MB, of any type, to a message, by choosing it or by dropping it on the chat. The file SHALL travel by `POST /api/support/chat/attachments` as `multipart/form-data` with the client-chosen `id`, an optional `text` of at most 2000 characters and the `file`, because a realtime frame holds at most 16 KB. The API SHALL answer 201 with the stored message, whose `attachment` holds the file's name and size. The text MAY be empty when a file is attached. The API SHALL refuse a missing or empty file, a file over 3 MB or a text over 2000 characters with 400, a message over the rate limit with 429, and an unavailable chat with 503, and store nothing. Sending the same `id` again SHALL store nothing and answer with the stored message. The attachment SHALL count against the rate limit of the member's messages. The stored message SHALL reach the member's open connections as a `support.message` frame. The member SHALL download an attachment of their own conversation with `GET /api/support/chat/attachments/:messageId`, which SHALL answer 404 for any other message. The download SHALL be served as an attachment with a generic content type, so the browser never runs it.

#### Scenario: Attaching a file
- **WHEN** a member sends a 1 MB file with the text "Скрин ошибки"
- **THEN** the API answers 201, the message carries the file name and size, and the file reaches the support topic as a document

#### Scenario: File only
- **WHEN** a member sends a file with no text
- **THEN** the message is stored with an empty text and its attachment

#### Scenario: Too large
- **WHEN** a member sends a file of 3 MB and one byte
- **THEN** the API answers 400 and stores nothing

#### Scenario: Dropping a file
- **WHEN** a member drags a file over the chat
- **THEN** the chat shows a placeholder saying that the file can be dropped there, and dropping it attaches the file to the next message

#### Scenario: Another member's file
- **WHEN** a member asks for an attachment of another member's conversation
- **THEN** the API answers 404

#### Scenario: Repeated id
- **WHEN** the same `id` is sent twice with a file
- **THEN** one message and one file are stored

### Requirement: A member reads the conversation

`GET /api/support/chat` SHALL return the conversation status and its messages from the oldest to the newest, at most the latest 100, with a way to load older ones. A message SHALL carry its author side, `MEMBER` or `SUPPORT`, its text, its time and its `attachment`, which is null or holds the file's name and size. A member SHALL see only their own conversation. A member who has never written SHALL get an empty conversation with the status `OPEN`.

#### Scenario: Reading history
- **WHEN** a conversation holds 150 messages
- **THEN** the first read returns the latest 100 and a way to load the earlier 50

#### Scenario: Another member's conversation
- **WHEN** a member asks for the conversation
- **THEN** the answer holds only messages of that member's own conversation

#### Scenario: Nothing written yet
- **WHEN** a member with no conversation asks for it
- **THEN** the answer has no messages and the status `OPEN`

### Requirement: Sending is limited in rate

A member SHALL be able to send at most 20 messages in 10 minutes, counted over all of the member's connections. A message over the limit SHALL be refused as `rate_limited` and stored nowhere.

#### Scenario: Over the limit
- **WHEN** a member sends a 21st message within 10 minutes
- **THEN** the member gets `support.refused` with the reason `rate_limited`

#### Scenario: Two windows
- **WHEN** a member sends 12 messages from one browser tab and 9 from another within 10 minutes
- **THEN** the 21st is refused

### Requirement: Each conversation has one topic in the support group

The first message of a conversation SHALL open a topic in the support group, titled with the member's name and the organization's name, and SHALL post the message there with the member's email and role. Every later message of the member SHALL be posted into the same topic. When the group refuses the post, the message SHALL still be stored and the member SHALL see it as sent, and the post SHALL be retried until it succeeds or the message is a day old.

#### Scenario: First message opens a topic
- **WHEN** a member with no conversation sends a message
- **THEN** a topic named after the member and the organization appears in the group with the message in it

#### Scenario: Later message
- **WHEN** the same member sends a second message
- **THEN** it appears in the same topic and no second topic opens

#### Scenario: Group unreachable
- **WHEN** Telegram refuses the post
- **THEN** the message is stored, the member sees it, and the post is retried

### Requirement: Operators answer inside the topic

A text message that anyone in the support group writes inside a conversation's topic SHALL be stored as a `SUPPORT` message of that conversation. The bot SHALL ignore messages from any other chat, messages outside a known topic, and messages that are not text. The member SHALL NOT see which operator wrote the message.

#### Scenario: Operator replies
- **WHEN** an operator writes "Проверяем" in a conversation's topic
- **THEN** the conversation gets a `SUPPORT` message with that text

#### Scenario: Another chat
- **WHEN** a message arrives from a chat other than the configured group
- **THEN** the bot stores nothing and answers nothing

#### Scenario: Operator identity
- **WHEN** a member reads a `SUPPORT` message
- **THEN** the message names no operator

### Requirement: Replies reach the member live

A `SUPPORT` message SHALL be delivered as a `support.message` frame to every open realtime connection of the conversation's member, and to no one else. A message the member sent SHALL also reach the member's other open connections, so every window shows the same conversation. Every `SUPPORT` message SHALL also raise an in-app notification of the kind `SUPPORT_REPLY` that opens the chat, unless the member already has an unread one, so a reply is never missed while the chat is closed. Opening the chat SHALL send a `support.read` frame that marks the conversation's `SUPPORT` messages read and the notification read. A status change SHALL reach the member's connections as a `support.status` frame.

#### Scenario: Open window
- **WHEN** an operator replies while the member has the chat open
- **THEN** the reply appears in the chat without a reload

#### Scenario: Chat closed
- **WHEN** an operator replies while the member has the app open but the chat closed
- **THEN** the member gets one unread `SUPPORT_REPLY` notification

#### Scenario: Two replies in a row
- **WHEN** a second reply arrives while the first notification is unread
- **THEN** the member still has one unread notification

#### Scenario: Opening the chat
- **WHEN** the member opens the chat
- **THEN** the replies and the notification become read

#### Scenario: Another member
- **WHEN** a reply is delivered
- **THEN** no other member's session receives it

#### Scenario: Two windows
- **WHEN** a member sends from one window while another window is open
- **THEN** both windows show the message

### Requirement: An operator closes a conversation and a message reopens it

The command `/close` in a topic SHALL set the conversation `CLOSED` and the bot SHALL confirm in the topic. The member SHALL see the closed status and still read the history. A new message from the member SHALL set the conversation `OPEN` again, post into the same topic and tell the group that the conversation is open again.

#### Scenario: Closing
- **WHEN** an operator sends `/close` in the topic
- **THEN** the conversation becomes `CLOSED` and the member sees that status

#### Scenario: Reopening
- **WHEN** the member writes to a closed conversation
- **THEN** the conversation becomes `OPEN`, the message goes into the same topic and the group is told

### Requirement: An unanswered message reaches the support email

When a `MEMBER` message has no `SUPPORT` message after it for 15 minutes, the API SHALL send one email to the support address with the member, the organization and the unanswered messages, and SHALL send no second email for the same wait. A reply, a `/close`, or an absent support address SHALL end the wait without an email.

#### Scenario: Nobody replies
- **WHEN** 15 minutes pass after a member's message with no reply
- **THEN** one email goes to the support address

#### Scenario: Reply in time
- **WHEN** an operator replies within 15 minutes
- **THEN** no email is sent

#### Scenario: More messages while waiting
- **WHEN** the member writes again before an operator replies
- **THEN** the wait is not restarted and at most one email is sent
