import { useMutation } from "@tanstack/react-query";
import { Link } from "react-router";
import { glassButton, iconLift, spinner } from "../../../shared/ui/styles";
import { Icon } from "../../../shared/ui/Icon";
import { fetchProcessedSchedule } from "../queries";
import { downloadSchedule } from "../export";

export function ScheduleExportActions() {
  const download = useMutation({
    mutationFn: fetchProcessedSchedule,
    onSuccess: downloadSchedule,
  });
  return (
    <div className="mb-5 space-y-2" aria-label="Export processed schedule">
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className={glassButton}
          disabled={download.isPending}
          onClick={() => download.mutate()}
        >
          {download.isPending ? (
            <span aria-hidden="true" className={spinner} />
          ) : (
            <Icon name="download" className={iconLift} />
          )}
          {download.isPending ? "Preparing download…" : "Download CSV"}
        </button>
        <Link className={glassButton} to="/timetable/print">
          <Icon name="print" className={iconLift} />
          Print / Save PDF
        </Link>
      </div>
      {download.isError && (
        <p role="alert" className="text-xs text-red-800 motion-safe:animate-rise">
          {download.error.message}
        </p>
      )}
    </div>
  );
}
