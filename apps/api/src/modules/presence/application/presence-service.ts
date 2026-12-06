import type { ActorContext, Clock } from "#shared/application/index.js";
import type { PresencePerson } from "../domain/presence.js";
import type { PresenceRegistry } from "./presence-registry.js";

export interface PresenceProfile {
  readonly image: string | null;
  readonly clientIds: readonly string[];
}

export interface PresenceProfiles {
  describe(actor: ActorContext): Promise<PresenceProfile>;
}

export interface PresenceAnnouncements {
  joined(person: PresencePerson, at: Date): void;
  left(person: PresencePerson, at: Date): void;
}

export interface PresenceActivityStore {
  record(userId: string, at: Date): Promise<void>;
}

export interface PresenceServiceDependencies {
  readonly registry: PresenceRegistry;
  readonly activity: PresenceActivityStore;
  readonly profiles: PresenceProfiles;
  readonly announce: PresenceAnnouncements;
  readonly clock: Clock;
}

export interface PresenceService {
  touch(actor: ActorContext, name: string): void;
  leave(userId: string): void;
  sweep(): void;
  flush(): Promise<void>;
}

export function createPresenceService(
  dependencies: PresenceServiceDependencies,
): PresenceService {
  const { registry, activity, profiles, announce, clock } = dependencies;
  const arriving = new Set<string>();

  const store = (userId: string, at: Date): void => {
    activity.record(userId, at).catch((error: unknown) => {
      console.error("Failed to store the last activity:", error);
    });
  };

  return {
    touch(actor, name) {
      if (registry.seen(actor.userId)) return;
      if (arriving.has(actor.userId)) return;
      arriving.add(actor.userId);

      profiles
        .describe(actor)
        .then(({ image, clientIds }) => {
          const person: PresencePerson = {
            userId: actor.userId,
            membershipId: actor.membershipId,
            orgId: actor.orgId,
            role: actor.role,
            name,
            image,
            clientIds,
          };
          registry.join(person);
          const at = clock.now();
          store(person.userId, at);
          announce.joined(person, at);
        })
        .catch(() => {})
        .finally(() => { arriving.delete(actor.userId); });
    },

    leave(userId) {
      const departure = registry.leave(userId);
      if (!departure) return;
      store(departure.person.userId, departure.lastSeenAt);
      announce.left(departure.person, clock.now());
    },

    sweep() {
      for (const { person, lastSeenAt } of registry.sweep()) {
        store(person.userId, lastSeenAt);
        announce.left(person, lastSeenAt);
      }
    },

    async flush() {
      await Promise.all(registry.snapshot().map(({ person, lastSeenAt }) =>
        activity.record(person.userId, lastSeenAt).catch((error: unknown) => {
          console.error("Failed to store the last activity:", error);
        }),
      ));
    },
  };
}
