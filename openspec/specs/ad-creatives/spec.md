# ad-creatives Specification

## Purpose

An ad's creative — the images, carousel frames or video the audience actually saw — kept beside the figures it produced, so a buyer judges an ad on the campaign screen instead of leaving for Ads Manager.

## Requirements

### Requirement: An ad carries the creative it was shown with

Every imported ad SHALL carry the creative it ran with: one entry for a single image or video, and one entry per frame for a carousel, each keeping its order and its provider identifier. An ad whose creative the provider does not describe SHALL still be listed, with no creative rather than an error.

#### Scenario: A single-image ad

- **WHEN** an imported ad runs one image
- **THEN** the ad carries one creative entry marked as an image

#### Scenario: A carousel ad

- **WHEN** an imported ad runs a carousel
- **THEN** the ad carries one entry per frame, in the order the frames are shown

#### Scenario: An ad without a described creative

- **WHEN** the provider returns an ad with no creative it can describe
- **THEN** the ad is imported and reads back with an empty creative list

### Requirement: Creative files are fetched when first looked at, then kept

An ad's creatives SHALL be read from the provider the first time someone opens that ad's preview, not while the daily import runs, so that importing figures stays fast and storage holds only what someone has looked at. Each file SHALL be copied in the best quality the provider offers: an image's original upload rather than a scaled thumbnail, and a video's largest preview frame as its poster. Each file SHALL then be copied into the system's own storage, and every later view SHALL be served from that copy without asking the provider again, except that creatives copied under an earlier, lower-quality rule SHALL be read from the provider once more on their next view and replaced when the provider answers. A file that could not be copied because downloading it or writing it to storage failed SHALL leave its creative to be read from the provider again on the next view, and until a copy succeeds the creative SHALL keep the file copied for it earlier, if there is one. A file skipped by rule, because it exceeds the size limit or is not of the creative's kind, SHALL NOT cause another read. A creative already stored SHALL keep working after the access token expires, the ad is paused, or the ad is removed at the provider. A video too large for the system's limit SHALL keep its poster frame and be shown through the provider's own rendering instead.

#### Scenario: First look

- **WHEN** a member opens the preview of an ad whose creatives are not stored yet
- **THEN** the creatives are read from the provider, their files are copied into storage, and they are shown

#### Scenario: Later looks

- **WHEN** the same ad's preview is opened again
- **THEN** the stored creatives are shown without any request to the provider

#### Scenario: Best quality

- **WHEN** an ad runs an image uploaded at 1080 px and a video whose provider offers preview frames of 130 px and 1080 px
- **THEN** the stored image is the 1080 px original and the video's poster is the 1080 px frame

#### Scenario: A creative stored under the earlier rule

- **WHEN** an ad whose creatives were copied before the best-quality rule is opened and its connection works
- **THEN** its creatives are read again, replaced with the better copies, and not read again on later views

#### Scenario: The earlier copy when the provider cannot answer

- **WHEN** such an ad is opened after its connection is gone
- **THEN** the earlier copies are shown and no error is reported

#### Scenario: A copy that fails

- **WHEN** an ad's image is read from the provider but writing it to storage fails
- **THEN** the creative is stored without a picture, and the next view reads it from the provider and copies the image

#### Scenario: A failed copy keeps the earlier picture

- **WHEN** an ad stored under the earlier rule is read again and copying its better image fails
- **THEN** the earlier picture is still shown, and the next view tries the better copy again

#### Scenario: A stored creative outlives the connection

- **WHEN** a project's Meta connection is removed or its token stops working
- **THEN** creatives stored earlier still show their pictures

#### Scenario: An ad nobody has opened, without a connection

- **WHEN** an ad whose creatives were never fetched is opened after the connection is gone
- **THEN** the dialog says in Russian that there is nothing to show, and no error is reported

#### Scenario: An oversized video

- **WHEN** a video creative exceeds the copying limit
- **THEN** its poster frame is stored, the ad is shown through the provider's own rendering, and later views do not read it from the provider again

### Requirement: Creative files follow the reach of their ad

A creative file SHALL be readable only by a member who may reach the project the ad belongs to, and SHALL be served by the API rather than by a public or provider link. A request for a creative of an unreachable or unknown ad SHALL answer 404.

#### Scenario: A member without reach

- **WHEN** a member who may not reach the project requests a creative file
- **THEN** the API answers 404 without revealing whether it exists

#### Scenario: A member with reach

- **WHEN** a member who may reach the project requests a creative file
- **THEN** the file is returned with its own content type

### Requirement: Creatives are previewed from the campaign screen

The ad set table SHALL open a preview dialog when an ad row is chosen. The dialog SHALL show the chosen ad's creative, name its ad, and let the viewer move to every other ad of the same ad set without closing it. A video creative SHALL play in the dialog. The dialog SHALL be closable by keyboard and SHALL say in Russian when an ad has no creative to show.

#### Scenario: Open an ad's creative

- **WHEN** a buyer chooses an ad row in the ad set table
- **THEN** a dialog opens showing that ad's creative and its name

#### Scenario: Page through the ad set

- **WHEN** the dialog is open on one ad of an ad set
- **THEN** the buyer can move to the previous and next ads of the same ad set

#### Scenario: Play a video creative

- **WHEN** the shown creative is a stored video
- **THEN** it plays inside the dialog

#### Scenario: An ad with nothing to show

- **WHEN** the shown ad carries no creative
- **THEN** the dialog says so in Russian and still allows moving to the other ads

### Requirement: A video with no stored file is shown through the provider's own preview

A video creative the provider will not hand over as a file SHALL be shown in the dialog through the provider's own rendering of the ad, fetched on demand rather than stored. The link to that rendering SHALL be obtained by the server, using the project's stored credentials, and SHALL follow the reach of the ad it belongs to. An ad whose preview the provider will not render SHALL keep its poster and its link out to the provider.

#### Scenario: Show a video the provider keeps

- **WHEN** the dialog shows a video creative with no stored file
- **THEN** the ad is rendered as the provider shows it, and the video plays there

#### Scenario: A preview asked for an unreachable ad

- **WHEN** a member who may not reach the project asks for an ad's preview
- **THEN** the API answers 404

#### Scenario: A project with no connection

- **WHEN** an ad's project has no advertising connection
- **THEN** the API answers 404 and the dialog keeps the poster and the link out

### Requirement: An ad imported from Google Ads carries its Google creative

An ad imported from Google Ads SHALL be given the creative Google describes for it, read from Google
Ads the first time someone opens the ad's preview and stored like a Meta creative. An image ad
SHALL give its image. A responsive display or Demand Gen ad SHALL give its images, marketing images
before square ones, in their order, and its YouTube videos. A video ad SHALL give its YouTube
videos. A search or text ad SHALL give one text creative. An ad carrying both media and text SHALL
give both, with the text last. An ad of a kind the system does not read, or an ad of a Performance
Max campaign, SHALL read back with no creative rather than an error.

#### Scenario: An image ad
- **WHEN** a member opens the preview of a Google image ad for the first time
- **THEN** its image is read, copied into storage and shown

#### Scenario: A display ad
- **WHEN** a member opens the preview of a responsive display ad with three marketing images and one logo
- **THEN** the three marketing images are shown in order, followed by the ad's headlines and descriptions

#### Scenario: A search ad
- **WHEN** a member opens the preview of a responsive search ad
- **THEN** one text creative shows its headlines and its descriptions

#### Scenario: An unreadable kind
- **WHEN** a member opens the preview of an ad of a kind the system does not read
- **THEN** the dialog says in Russian that there is nothing to show

### Requirement: A text creative holds an ad's words

A creative MAY be of the kind text, with no file. It SHALL keep the ad's headlines in its title and
its descriptions in its body, one per line, in the order the provider gives them, and SHALL be
shown as two lists headed Заголовки and Описания. A Yandex ad's texts SHALL be kept as its
descriptions.

#### Scenario: Headlines and descriptions
- **WHEN** a responsive search ad has fifteen headlines and four descriptions
- **THEN** its text creative lists the fifteen headlines under Заголовки and the four descriptions under Описания

#### Scenario: A Yandex text ad
- **WHEN** a Direct text ad has a headline, a second headline and a text
- **THEN** its text creative lists the two headlines under Заголовки and the text under Описания

### Requirement: A video creative may link to where it can be watched

A creative MAY carry the address of the page where its video is watched. For a Google ad's YouTube
video it SHALL be the video's YouTube address, and for a Yandex ad's video it SHALL be Direct's
preview address of that video. Such a creative SHALL keep a stored copy of the video's thumbnail
as its poster rather than a copy of the video. The preview SHALL show the poster with a link to
watch the video, and SHALL NOT offer the rendered preview of Meta for it.

#### Scenario: A YouTube video
- **WHEN** a member opens the preview of a Google video ad
- **THEN** the video's thumbnail is shown with a link to watch it on YouTube, and no video file is stored

#### Scenario: A Yandex video
- **WHEN** a member opens the preview of a Direct text ad with a video
- **THEN** the video's thumbnail is shown with a link to watch it in Direct's preview, and no video file is stored

#### Scenario: Meta keeps its rendered preview
- **WHEN** a member opens a Meta video ad whose video is too large to copy
- **THEN** the dialog still shows Meta's rendered preview of it

### Requirement: An ad imported from Yandex Direct carries its Yandex creative

An ad imported from Yandex Direct SHALL be given the creative Direct describes for it, read from
Direct the first time someone opens the ad's preview and stored like a Meta creative. A text ad
or a mobile app ad SHALL give its image when it has one, its video when it has one, and one text
creative with its headlines and its text. A responsive ad SHALL give its images in their order,
its videos, and one text creative with its headlines and texts. An image ad SHALL give its image.
A dynamic ad SHALL give its image when it has one and a text creative with its text. An ad made
in Direct's ad builder SHALL give its thumbnail as an image, or for a video ad its thumbnail as a
video's poster with a link to watch it. An ad carrying both media and text SHALL give both, with
the text last. An ad whose content Direct builds from a product feed, or an ad of a kind the
system does not read, SHALL read back with no creative rather than an error.

#### Scenario: A text ad with an image
- **WHEN** a member opens the preview of a Direct text ad with an image for the first time
- **THEN** its image is read, copied into storage and shown, followed by its two headlines and its text

#### Scenario: A responsive ad
- **WHEN** a member opens the preview of a responsive ad with three images, five headlines and two texts
- **THEN** the three images are shown in order, followed by the five headlines under Заголовки and the two texts under Описания

#### Scenario: A video from the ad builder
- **WHEN** a member opens the preview of a Direct video ad made in the ad builder
- **THEN** its thumbnail is shown with a link to watch the video, and no video file is stored

#### Scenario: A feed-built ad
- **WHEN** a member opens the preview of a shopping ad built from a product feed
- **THEN** the dialog says in Russian that there is nothing to show
