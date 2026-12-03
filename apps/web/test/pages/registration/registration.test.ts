import { NO_AVATAR } from "@/pages/registration/AvatarStep.js";
import { saveStashedAvatar, stashAvatar } from "@/pages/registration/registration.js";

const KEY = "adpulse.registration.avatar";

beforeEach(() => { localStorage.clear(); });

describe("the avatar kept between registering and confirming", () => {
  it("keeps nothing when no avatar was chosen", async () => {
    await stashAvatar("a@acme.com", NO_AVATAR);

    expect(localStorage.getItem(KEY)).toBeNull();
  });

  it("clears an older choice when none is made now", async () => {
    localStorage.setItem(KEY, "{}");

    await stashAvatar("a@acme.com", NO_AVATAR);

    expect(localStorage.getItem(KEY)).toBeNull();
  });

  it("saves nothing and forgets the choice when it belongs to another address", async () => {
    localStorage.setItem(KEY, JSON.stringify({ email: "other@acme.com", options: { a: 1 }, dataUrl: null }));
    const save = vi.fn();

    await saveStashedAvatar("a@acme.com", save);

    expect(save).not.toHaveBeenCalled();
    expect(localStorage.getItem(KEY)).toBeNull();
  });

  it("survives a broken entry", async () => {
    localStorage.setItem(KEY, "not json");
    const save = vi.fn();

    await expect(saveStashedAvatar(null, save)).resolves.toBeUndefined();

    expect(save).not.toHaveBeenCalled();
  });
});
