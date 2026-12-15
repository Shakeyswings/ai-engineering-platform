import { describe, expect, it } from "vitest";
import {
  InMemoryMissionRepository,
  createMissionRepository,
  type MissionRepository,
} from "./mission-repository";

function seed(repository: MissionRepository, title = "Contract mission") {
  return repository.create({ title, objective: "Verify repository contracts" });
}

describe("MissionRepository contracts", () => {
  it("creates a mission with contract defaults and a generated identity", () => {
    const repository = createMissionRepository();
    const mission = seed(repository);

    expect(repository).toBeInstanceOf(InMemoryMissionRepository);
    expect(mission.id).toMatch(/^mission-[0-9a-f-]{36}$/);
    expect(mission.status).toBe("Draft");
    expect(mission.priority).toBe("Medium");
    expect(mission.version).toBe(1);
    expect(mission.createdAt).toBeTruthy();
    expect(mission.updatedAt).toBe(mission.createdAt);
    expect(Number.isNaN(Date.parse(mission.createdAt))).toBe(false);
  });

  it("returns null for an unknown mission and the record for a known one", () => {
    const repository = createMissionRepository();
    const mission = seed(repository);

    expect(repository.get("mission-missing")).toBeNull();
    expect(repository.get(mission.id)?.id).toBe(mission.id);
  });

  it("lists every mission ordered by most recently updated", () => {
    const repository = createMissionRepository();
    const first = seed(repository, "First");
    const second = seed(repository, "Second");
    repository.update(first.id, { title: "First updated" });

    const list = repository.list();
    expect(list).toHaveLength(2);
    expect(list[0].updatedAt.localeCompare(list[1].updatedAt)).toBeGreaterThanOrEqual(0);
    expect(new Set(list.map((mission) => mission.id))).toEqual(new Set([first.id, second.id]));
  });

  it("updates a mission without changing identity, status or creation time, and bumps the version", () => {
    const repository = createMissionRepository();
    const mission = seed(repository);

    const updated = repository.update(mission.id, { priority: "High", objective: "Changed" });

    expect(updated.id).toBe(mission.id);
    expect(updated.status).toBe(mission.status);
    expect(updated.createdAt).toBe(mission.createdAt);
    expect(updated.priority).toBe("High");
    expect(updated.objective).toBe("Changed");
    expect(updated.version).toBe(mission.version + 1);
    expect(updated.updatedAt >= mission.updatedAt).toBe(true);
  });

  it("applies an allowed transition and rejects a disallowed one", () => {
    const repository = createMissionRepository();
    const mission = seed(repository);

    const generated = repository.transition(mission.id, "Generated");
    expect(generated.status).toBe("Generated");
    expect(generated.version).toBe(mission.version + 1);

    expect(() => repository.transition(mission.id, "Draft")).toThrow(
      "Mission cannot transition from Generated to Draft.",
    );
  });

  it("fails closed for unknown missions on update and transition", () => {
    const repository = createMissionRepository();

    expect(() => repository.update("mission-missing", { title: "x" })).toThrow(
      "Mission mission-missing was not found.",
    );
    expect(() => repository.transition("mission-missing", "Generated")).toThrow(
      "Mission mission-missing was not found.",
    );
  });
});
