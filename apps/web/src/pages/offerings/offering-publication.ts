export function publicationStatusLabel(published: boolean) {
  return published ? "Published" : "Draft";
}

export function publicationAction(published: boolean) {
  return published
    ? { label: "Unpublish", pendingLabel: "Unpublishing…", nextPublished: false }
    : { label: "Publish", pendingLabel: "Publishing…", nextPublished: true };
}

export function publicationSuccessMessage(courseCode: string, published: boolean) {
  return published
    ? `${courseCode} is now published and available for scheduling.`
    : `${courseCode} was unpublished and is now a draft.`;
}

export function publicationErrorMessage(status: number, message?: string) {
  if (status === 401) return "Your session has expired. Sign in again before changing publication.";
  if (status === 403)
    return message === "Untrusted request origin."
      ? "This page could not be verified. Reload it and try again."
      : "You do not have permission to publish or unpublish course offerings.";
  if (status === 404)
    return "This course offering no longer exists. Reload the list and try again.";
  if ((status === 400 || status === 409) && message) return message;
  return "Could not change the offering's publication. Please try again.";
}
