import { MutationObserver, QueryClient } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "../../shared/api/client";
import { notify } from "../../shared/ui/messages";
import {
  publicationAction,
  publicationErrorMessage,
  publicationStatusLabel,
  publicationSuccessMessage,
} from "./offering-publication";
import {
  offeringPublicationMutation,
  setOfferingPublication,
  type OfferingDetail,
} from "./queries";

const offeringId = "c31000000000000000000023";

afterEach(() => vi.restoreAllMocks());

function respond(status: number, data?: unknown, error?: unknown) {
  return vi.spyOn(apiClient, "PATCH").mockResolvedValue({
    data,
    error,
    response: new Response(null, { status }),
  } as never);
}

describe("publication status and action", () => {
  it("labels the current state in text, not only with colour", () => {
    expect(publicationStatusLabel(true)).toBe("Published");
    expect(publicationStatusLabel(false)).toBe("Draft");
  });

  it("offers Publish for a draft and Unpublish for a published offering", () => {
    expect(publicationAction(false)).toEqual({
      label: "Publish",
      pendingLabel: "Publishing…",
      nextPublished: true,
    });
    expect(publicationAction(true)).toEqual({
      label: "Unpublish",
      pendingLabel: "Unpublishing…",
      nextPublished: false,
    });
  });

  it("describes publish and unpublish success", () => {
    expect(publicationSuccessMessage("CSEN 501", true)).toBe(
      "CSEN 501 is now published and available for scheduling.",
    );
    expect(publicationSuccessMessage("CSEN 501", false)).toBe(
      "CSEN 501 was unpublished and is now a draft.",
    );
  });
});

describe("publicationErrorMessage", () => {
  it("shows the server's blocking reason for a conflict", () => {
    const blocked =
      "This offering cannot be unpublished because it is used by a processed schedule.";
    expect(publicationErrorMessage(409, blocked)).toBe(blocked);
  });

  it("explains session, permission, origin, missing and generic failures", () => {
    expect(publicationErrorMessage(401)).toMatch(/session has expired/);
    expect(publicationErrorMessage(403, "Forbidden")).toBe(
      "You do not have permission to publish or unpublish course offerings.",
    );
    expect(publicationErrorMessage(403, "Untrusted request origin.")).toMatch(
      /could not be verified/,
    );
    expect(publicationErrorMessage(404)).toMatch(/no longer exists/);
    expect(publicationErrorMessage(500)).toBe(
      "Could not change the offering's publication. Please try again.",
    );
  });
});

describe("setOfferingPublication", () => {
  it.each([true, false])(
    "sends published=%s for the selected offering through the typed client",
    async (published) => {
      const updated = { id: offeringId, published } as OfferingDetail;
      const patch = respond(200, updated);
      await expect(setOfferingPublication({ offeringId, published })).resolves.toBe(updated);
      expect(patch).toHaveBeenCalledWith("/api/offerings/{offeringId}/publication", {
        params: { path: { offeringId } },
        body: { published },
      });
    },
  );

  it("rejects with the readable blocking message when unpublishing is blocked", async () => {
    const message =
      "This offering cannot be unpublished because it is used by an active schedule that is Ready for Student Review.";
    respond(409, undefined, { message });
    await expect(setOfferingPublication({ offeringId, published: false })).rejects.toThrow(message);
  });

  it("does not return a changed offering when the request fails", async () => {
    respond(409, undefined, { message: "Blocked." });
    const result = await setOfferingPublication({ offeringId, published: false }).catch(
      () => "rejected",
    );
    expect(result).toBe("rejected");
  });

  it("reports an unreachable server", async () => {
    vi.spyOn(apiClient, "PATCH").mockRejectedValue(new TypeError("Failed to fetch"));
    await expect(setOfferingPublication({ offeringId, published: true })).rejects.toThrow(
      "Could not reach the server. Check your connection and try again.",
    );
  });
});

describe("publication mutation cache and feedback", () => {
  const termId = "c31000000000000000000001";
  const draft = {
    id: offeringId,
    academicTermId: termId,
    published: false,
    course: { code: "CSEN 501" },
  } as OfferingDetail;

  function setup() {
    const cache = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
    cache.setQueryData(["offering", offeringId], draft);
    cache.setQueryData(["offerings", termId], [draft]);
    const observer = new MutationObserver(cache, offeringPublicationMutation(cache, termId));
    const success = vi.spyOn(notify, "success").mockImplementation(() => "");
    const failure = vi.spyOn(notify, "error").mockImplementation(() => "");
    const invalidate = vi.spyOn(cache, "invalidateQueries");
    return { cache, observer, success, failure, invalidate };
  }

  it("stores the server's offering, refreshes the term list and confirms success", async () => {
    const { cache, observer, success, invalidate } = setup();
    respond(200, { ...draft, published: true });
    await observer.mutate({ offeringId, published: true });
    expect(cache.getQueryData<OfferingDetail>(["offering", offeringId])?.published).toBe(true);
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["offerings", termId] });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["offering", offeringId] });
    expect(success).toHaveBeenCalledWith("CSEN 501 is now published and available for scheduling.");
  });

  it("confirms a successful unpublish", async () => {
    const { observer, success } = setup();
    respond(200, { ...draft, published: false });
    await observer.mutate({ offeringId, published: false });
    expect(success).toHaveBeenCalledWith("CSEN 501 was unpublished and is now a draft.");
  });

  it("keeps the cached published state and shows the reason when unpublishing is blocked", async () => {
    const { cache, observer, failure, invalidate } = setup();
    const published = { ...draft, published: true };
    cache.setQueryData(["offering", offeringId], published);
    const message =
      "This offering cannot be unpublished because it is used by a processed schedule.";
    respond(409, undefined, { message });
    await expect(observer.mutate({ offeringId, published: false })).rejects.toThrow(message);
    expect(cache.getQueryData<OfferingDetail>(["offering", offeringId])?.published).toBe(true);
    expect(failure).toHaveBeenCalledWith(message);
    expect(invalidate).not.toHaveBeenCalled();
  });
});
