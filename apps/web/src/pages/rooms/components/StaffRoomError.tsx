import { useEffect, useRef } from "react";
import { staffRoomErrorMessage } from "../../../shared/api/staff-rooms";
import { RoomConflictNotice } from "../../../shared/ui/RoomConflictNotice";

export function StaffRoomError({ error }: { error: unknown }) {
  const ref = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (error) ref.current?.focus();
  }, [error]);
  if (!error) return null;
  return (
    <>
      <p
        ref={ref}
        tabIndex={-1}
        role="alert"
        className="my-4 break-words rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-900"
      >
        {typeof error === "string" ? error : staffRoomErrorMessage(error)}
      </p>
      <RoomConflictNotice error={error} />
    </>
  );
}
