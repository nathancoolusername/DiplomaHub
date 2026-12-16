import { getCurrentUserProfile } from "@/app/lib/get-current-user";
import { getHubItems } from "@/app/lib/actions/hub";
import { getMyHubSubjects } from "@/app/lib/hub-subjects";
import { DiplomaProHome, loadDiplomaProHome } from "./pro-home/DiplomaProHome";

// One Home for everyone. Students who haven't finished setting up get the
// Welcome screens over it (OnboardingGate, inside DiplomaProHome).
export default async function SignedInHome() {
  // Home's own data starts now, alongside this. Both batches are marked handled
  // inside; DiplomaProHome still throws any error when it awaits them.
  const homeData = loadDiplomaProHome();
  const [profile, itemsResult, hubSubjects] = await Promise.all([getCurrentUserProfile(), getHubItems(), getMyHubSubjects()]);
  return (
    <DiplomaProHome nextDaysItems={itemsResult.success ? itemsResult.data : []} hubSubjects={hubSubjects.subjectIds} data={homeData} isMyp={profile?.ib_year === "MYP"} />
  );
}
