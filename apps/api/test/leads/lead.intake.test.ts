import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "../../src/shared/infrastructure/prisma.js";
import { PrismaUnitOfWork } from "../../src/shared/infrastructure/prisma-unit-of-work.js";
import { RandomIdGenerator } from "../../src/shared/infrastructure/id-generator.js";
import { createLeadIntake, type IncomingLead } from "../../src/modules/leads/index.js";
import { PrismaLeadIntakeRepository } from "../../src/modules/leads/infrastructure/prisma-lead-intake-repository.js";
import { resetDb, seedProject } from "../helpers/db.js";
import { currentOrg, signInAs } from "../helpers/auth.js";

const unitOfWork = new PrismaUnitOfWork(prisma);
let orgId: string;
let projectId: string;
let publish: ReturnType<typeof vi.fn>;
let intake: ReturnType<typeof createLeadIntake>;

beforeEach(async () => {
  await resetDb();
  const member = await signInAs();
  orgId = (await currentOrg()).id;
  ({ projectId } = await seedProject(member.user.id));
  publish = vi.fn();
  intake = createLeadIntake({
    intake: new PrismaLeadIntakeRepository(unitOfWork),
    ids: new RandomIdGenerator(),
    unitOfWork,
    publish,
  });
});

afterAll(() => prisma.$disconnect());

const incoming =(externalId: string, overrides: Partial<IncomingLead> = {}): IncomingLead => ({
  externalId,
  name: `Лид ${externalId}`, company: null, phone: "+375291234567", email: null,
  source: {
    accountId: "123", formId: "f1",
    campaign: { externalId: "c1", name: "Весна" },
    adSet: { externalId: "s1", name: "Москва" },
    ad: { externalId: "555", name: "Видео 1" },
    submittedAt: new Date("2026-09-10T10:00:00Z"),
    answers: [{ question: "full_name", values: [`Лид ${externalId}`] }],
    answersOmitted: false,
  },
  ...overrides,
});

const deliver = (leads: IncomingLead[], target = { orgId, projectId }) =>
  unitOfWork.run((context) => intake.deliver(context, { ...target, leads }));

const boardLeads = (board: string) =>
  prisma.lead.findMany({ where: { orgId, projectId: board }, orderBy: [{ stage: "asc" }, { position: "asc" }] });

describe("lead intake", () => {
  it("reuses a contact by email before phone and preserves its values", async () => {
    const clientId = (await prisma.project.findUniqueOrThrow({ where: { id: projectId } })).clientId;
    const byEmail = await prisma.person.create({ data: { orgId, clientId, name: "Existing email", email: "Anna@Example.com", phone: "+375291111111" } });
    const byPhone = await prisma.person.create({ data: { orgId, clientId, name: "Existing phone", phone: "+375292222222" } });
    await deliver([incoming("email", { email: "anna@example.com", phone: "+375292222222" })]);
    const lead = await prisma.lead.findFirstOrThrow({ where: { name: "Лид email" } });
    expect(lead.personId).toBe(byEmail.id);
    expect((await prisma.person.findUniqueOrThrow({ where: { id: byEmail.id } })).phone).toBe("+375291111111");
    expect((await prisma.person.findUniqueOrThrow({ where: { id: byPhone.id } })).name).toBe("Existing phone");
    expect(await prisma.person.count()).toBe(2);
  });

  it("reuses a contact by phone digits and creates an organization from the company answer", async () => {
    const clientId = (await prisma.project.findUniqueOrThrow({ where: { id: projectId } })).clientId;
    const existing = await prisma.person.create({ data: { orgId, clientId, name: "Existing", phone: "+375 (29) 123-45-67" } });
    await deliver([incoming("phone", { phone: "375291234567", company: " Romashka " })]);
    const lead = await prisma.lead.findFirstOrThrow({ where: { name: "Лид phone" }, include: { company: true } });
    expect(lead.personId).toBe(existing.id);
    expect(lead.company).toMatchObject({ name: "Romashka" });
    expect((await prisma.person.findUniqueOrThrow({ where: { id: existing.id } })).companyId).toBeNull();
    await deliver([incoming("again", { phone: "+375291234567", company: "romashka" })]);
    expect(await prisma.company.count()).toBe(1);
    expect(await prisma.person.count()).toBe(1);
  });

  it("creates a new contact linked to its organization and keeps clients apart", async () => {
    const other = await seedProject("unused", "Other");
    await deliver([incoming("first", { phone: null, email: "anna@example.com", company: "Romashka" })]);
    await deliver([incoming("second", { phone: null, email: "ANNA@example.com", company: "Romashka" })], { orgId, projectId: other.projectId });
    const rows = await prisma.lead.findMany({ include: { person: true, company: true }, orderBy: { name: "asc" } });
    expect(rows).toHaveLength(2);
    expect(rows[0].personId).not.toBe(rows[1].personId);
    expect(rows[0].companyId).not.toBe(rows[1].companyId);
    expect(rows.every((row) => row.person?.companyId === row.companyId)).toBe(true);
    expect(await prisma.person.count()).toBe(2);
  });

  it("places imported leads first in Новый лид on the project's board, ahead of leads already there", async () => {
    await prisma.lead.create({ data: { name: "Вручную", orgId, projectId, position: 0 } });

    const result = await deliver([incoming("L1"), incoming("L2")]);

    expect(result).toEqual({ created: 2 });
    const rows = await boardLeads(projectId);
    expect(rows.map((row) => [row.name, row.stage, row.position])).toEqual([
      ["Лид L1", "NEW", 0], ["Лид L2", "NEW", 1], ["Вручную", "NEW", 2],
    ]);
    const imported = await prisma.lead.findFirstOrThrow({ where: { name: "Лид L1" }, include: { metaSource: true, metaKey: true, person: true } });
    expect(imported).toMatchObject({ origin: "META", projectId, person: { name: "Лид L1", phone: "+375291234567" } });
    expect(imported.metaSource).toMatchObject({ formId: "f1", campaignName: "Весна", adSetName: "Москва", adName: "Видео 1", adExternalId: "555" });
    expect(imported.metaKey).toMatchObject({ orgId, externalId: "L1" });
  });

  it("never places a lead on another project's board", async () => {
    const sibling = await prisma.project.create({ data: { clientId: (await prisma.project.findUniqueOrThrow({ where: { id: projectId } })).clientId, name: "Соседний", position: 1 } });
    const other = await seedProject("unused", "Другой клиент");

    await deliver([incoming("L1")]);

    expect(await boardLeads(sibling.id)).toEqual([]);
    expect(await boardLeads(other.projectId)).toEqual([]);
    expect(await boardLeads(projectId)).toHaveLength(1);
  });

  it("skips a Meta lead already imported, in a later poll or twice in one", async () => {
    await deliver([incoming("L1"), incoming("L1")]);
    const again = await deliver([incoming("L1", { name: "Изменено" })]);

    expect(again).toEqual({ created: 0 });
    expect((await boardLeads(projectId)).map((row) => row.name)).toEqual(["Лид L1"]);
  });

  it("does not bring back an imported lead a member deleted", async () => {
    await deliver([incoming("L1")]);
    await prisma.lead.deleteMany({ where: { orgId } });

    expect(await deliver([incoming("L1")])).toEqual({ created: 0 });
    expect(await boardLeads(projectId)).toEqual([]);
  });

  it("keeps one lead and contiguous positions under concurrent intake", async () => {
    await Promise.all([
      deliver([incoming("L1"), incoming("L2")]),
      deliver([incoming("L2"), incoming("L3")]),
    ]);

    const rows = await boardLeads(projectId);
    expect(rows.map((row) => row.name).sort()).toEqual(["Лид L1", "Лид L2", "Лид L3"]);
    expect(rows.map((row) => row.position)).toEqual([0, 1, 2]);
    expect(await prisma.metaLead.count()).toBe(3);
  });

  it("attributes imported leads to no member in the audit trail", async () => {
    await deliver([incoming("L1")]);

    expect(await prisma.auditEvent.count()).toBe(0);
  });

  it("announces a board only when asked after the commit, and a rolled back intake leaves nothing", async () => {
    await expect(unitOfWork.run(async (context) => {
      await intake.deliver(context, { orgId, projectId, leads: [incoming("L1")] });
      expect(publish).not.toHaveBeenCalled();
      throw new Error("lost the lease");
    })).rejects.toThrow("lost the lease");

    expect(await boardLeads(projectId)).toEqual([]);
    expect(await prisma.metaLead.count()).toBe(0);
    expect(publish).not.toHaveBeenCalled();

    await deliver([incoming("L1")]);
    intake.announce({ orgId, projectId });
    expect(publish).toHaveBeenCalledExactlyOnceWith({ kind: "crm.changed", orgId, board: projectId, resources: ['leads', 'records', 'counts'] });
  });
});

describe("attribution of imported leads", () => {
  async function seedHierarchy(target = projectId) {
    const campaign = await prisma.campaign.create({ data: { projectId: target, name: "Весна", channel: "META", externalId: target === projectId ? "c1" : `c-${target}`, position: 0 } });
    const adSet = await prisma.adSet.create({ data: { campaignId: campaign.id, name: "Москва", externalId: "s1", position: 0 } });
    const ad = await prisma.ad.create({ data: { adSetId: adSet.id, name: "Видео 1", externalId: "555", position: 0 } });
    return { campaign, ad };
  }

  it("links the campaign and ad already imported into the project", async () => {
    const { campaign, ad } = await seedHierarchy();

    await deliver([incoming("L1")]);

    expect(await prisma.lead.findFirstOrThrow({ where: { orgId } })).toMatchObject({ campaignId: campaign.id, adId: ad.id });
  });

  it("does not link an ad with the same Meta identifier in another project", async () => {
    const other = await seedProject("unused", "Другой");
    await seedHierarchy(other.projectId);

    await deliver([incoming("L1")]);

    expect(await prisma.lead.findFirstOrThrow({ where: { orgId } })).toMatchObject({ campaignId: null, adId: null });
  });

  it("links leads once a later advertising import brings their campaign and ad, and announces the board", async () => {
    await deliver([incoming("L1")]);
    expect(await prisma.lead.findFirstOrThrow({ where: { orgId } })).toMatchObject({ campaignId: null, adId: null });
    const { campaign, ad } = await seedHierarchy();

    await intake.link(projectId);

    expect(await prisma.lead.findFirstOrThrow({ where: { orgId } })).toMatchObject({ campaignId: campaign.id, adId: ad.id });
    expect(publish).toHaveBeenCalledExactlyOnceWith({ kind: "crm.changed", orgId, board: projectId, resources: ['leads', 'records', 'counts'] });
  });

  it("releases links when the campaign and ad are removed locally, keeping the Meta names", async () => {
    const { campaign } = await seedHierarchy();
    await deliver([incoming("L1")]);

    await prisma.campaign.delete({ where: { id: campaign.id } });
    await intake.link(projectId);

    const lead = await prisma.lead.findFirstOrThrow({ where: { orgId }, include: { metaSource: true } });
    expect(lead).toMatchObject({ campaignId: null, adId: null, projectId });
    expect(lead.metaSource).toMatchObject({ campaignName: "Весна", adSetName: "Москва", adName: "Видео 1" });
    expect(publish).not.toHaveBeenCalled();
  });

  it("leaves hand-made leads of the project alone", async () => {
    await prisma.lead.create({ data: { name: "Вручную", orgId, projectId } });
    await seedHierarchy();

    await intake.link(projectId);

    expect(await prisma.lead.findFirstOrThrow({ where: { name: "Вручную" } })).toMatchObject({ campaignId: null, adId: null });
  });
});

describe("links website and imported leads to the ad their tags name", () => {
  const AD = "120248687922910485";
  const tags = { utmSource: null, utmMedium: null, utmCampaign: null, utmContent: null, utmTerm: null };
  let website = 0;

  async function seedAd(name: string, externalId = AD, target = projectId) {
    const campaign = await prisma.campaign.create({ data: { projectId: target, name, channel: "META", externalId: `c-${name}-${target}`, position: 0 } });
    const adSet = await prisma.adSet.create({ data: { campaignId: campaign.id, name: `${name} set`, externalId: `s-${name}-${target}`, position: 0 } });
    const ad = await prisma.ad.create({ data: { adSetId: adSet.id, name: `${name} ad`, externalId, position: 0 } });
    return { campaign, ad };
  }

  const arrive = (utm: Partial<typeof tags>, campaignId?: string) => unitOfWork.run((context) => intake.deliverWebsite(context, {
    orgId, projectId, submittedAt: new Date("2026-11-20T10:00:00Z"), ...(campaignId ? { campaignId } : {}),
    lead: { externalId: `w${++website}`, name: "Сайт", company: null, phone: null, email: null, pageUrl: null, referrer: null, answers: [], ...tags, ...utm },
  }));
  const websiteLead = () => prisma.lead.findFirstOrThrow({ where: { orgId, origin: "WEBSITE" }, orderBy: { createdAt: "desc" } });

  it.each(["utmSource", "utmMedium", "utmCampaign", "utmContent", "utmTerm"] as const)("links the ad and its campaign named in %s", async (tag) => {
    const { campaign, ad } = await seedAd("Весна");

    await arrive({ [tag]: AD });

    expect(await websiteLead()).toMatchObject({ adId: ad.id, campaignId: campaign.id });
  });

  it("finds the ID among other words of a tag", async () => {
    const { ad } = await seedAd("Весна");

    await arrive({ utmContent: `ag:${AD} | 1 creo | vid | 18.11.26` });

    expect(await websiteLead()).toMatchObject({ adId: ad.id });
  });

  it("links a lead once a later advertising import brings its ad, and announces the board", async () => {
    await arrive({ utmTerm: AD });
    expect(await websiteLead()).toMatchObject({ adId: null, campaignId: null });
    const { campaign, ad } = await seedAd("Весна");

    await intake.link(projectId);

    expect(await websiteLead()).toMatchObject({ adId: ad.id, campaignId: campaign.id });
    expect(publish).toHaveBeenCalledExactlyOnceWith({ kind: "crm.changed", orgId, board: projectId, resources: ['leads', 'records', 'counts'] });
  });

  it("keeps a quiz lead in its campaign and links no ad of another campaign", async () => {
    const spring = await seedAd("Весна", "100000000000001");
    await seedAd("Осень");

    await arrive({ utmTerm: AD }, spring.campaign.id);

    expect(await websiteLead()).toMatchObject({ adId: null, campaignId: spring.campaign.id });
  });

  it("links the ad of the lead's own campaign", async () => {
    const { campaign, ad } = await seedAd("Весна");

    await arrive({ utmTerm: AD }, campaign.id);

    expect(await websiteLead()).toMatchObject({ adId: ad.id, campaignId: campaign.id });
  });

  it("links no ad when the tags name two ads of the project", async () => {
    await seedAd("Весна");
    await seedAd("Осень", "120248687922910999");

    await arrive({ utmTerm: AD, utmContent: "120248687922910999" });

    expect(await websiteLead()).toMatchObject({ adId: null, campaignId: null });
  });

  it("does not link an ad of another project", async () => {
    const other = await seedProject("unused", "Другой");
    await seedAd("Весна", AD, other.projectId);

    await arrive({ utmTerm: AD });

    expect(await websiteLead()).toMatchObject({ adId: null, campaignId: null });
  });

  async function seedAdSet(externalId: string, adNames: readonly string[]) {
    const campaign = await prisma.campaign.create({ data: { projectId, name: "US | MN | Leads", channel: "META", externalId: "120248687157100001", position: 0 } });
    const adSet = await prisma.adSet.create({ data: { campaignId: campaign.id, name: "Broad | 18-65 | 50$", externalId, position: 0 } });
    const ads = [];
    for (const [position, name] of adNames.entries()) {
      ads.push(await prisma.ad.create({ data: { adSetId: adSet.id, name, externalId: `12024868715710${position}999`, position } }));
    }
    return { campaign, ads };
  }

  it("links the ad its set's ID and its name in the tags point to", async () => {
    const { campaign, ads } = await seedAdSet("120248687157100485", [
      "3 creo | vid | broad - Nadia | 18.11.26", "1 creo | vid | broad - house | 18.11.26", "2 creo | vid | broad - Denis | 18.11.26",
    ]);

    await arrive({ utmTerm: "120248687157100485", utmContent: "1 creo | vid | broad - house | 18.11.26" });

    expect(await websiteLead()).toMatchObject({ adId: ads[1]!.id, campaignId: campaign.id });
  });

  it("matches the ad name ignoring letter case and surrounding spaces", async () => {
    const { ads } = await seedAdSet("120248687157100485", ["Видео Весна", "Видео Осень"]);

    await arrive({ utmTerm: "120248687157100485", utmContent: "  видео осень " });

    expect(await websiteLead()).toMatchObject({ adId: ads[1]!.id });
  });

  it("links the only ad of the set the tags name", async () => {
    const { ads } = await seedAdSet("120248687157100485", ["Единственное"]);

    await arrive({ utmTerm: "120248687157100485" });

    expect(await websiteLead()).toMatchObject({ adId: ads[0]!.id });
  });

  it("links no ad when the set has several ads and no tag names one of them", async () => {
    await seedAdSet("120248687157100485", ["Видео Весна", "Видео Осень"]);

    await arrive({ utmTerm: "120248687157100485", utmContent: "Другое видео" });

    expect(await websiteLead()).toMatchObject({ adId: null, campaignId: null });
  });

  it("keeps the ad a lead is already linked to", async () => {
    const first = await seedAd("Весна", "100000000000001");
    await seedAd("Осень");
    await arrive({ utmTerm: AD });
    const lead = await websiteLead();
    await prisma.lead.update({ where: { id: lead.id }, data: { adId: first.ad.id, campaignId: first.campaign.id } });

    await intake.link(projectId);

    expect(await websiteLead()).toMatchObject({ adId: first.ad.id, campaignId: first.campaign.id });
    expect(publish).not.toHaveBeenCalled();
  });
});
