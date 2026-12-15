import { Wordmark } from "@/components/season";
import { pilot } from "@/domains/organizations/branding";

export const metadata = { title: "Report deleted" };

export default function ReportDeleted() {
  return <main className="mobile-report"><header className="mobile-brand"><Wordmark name={pilot.name} tagline={pilot.tagline} mark={pilot.mark} /></header><h1>Laporan dihapus</h1><p>Your report and session data have been deleted.</p></main>;
}
