import { pageStaff } from "@/components/operations";
import { listStores } from "@/domains/stores/service";
import { StaffQueue } from "./staff-queue";

export default async function Staff() {
  const scope = await pageStaff("staff");
  const stores = await listStores(scope);
  return (
    <>
      {stores.length ? (
        <StaffQueue stores={stores} />
      ) : (
        <p>No stores are assigned.</p>
      )}
    </>
  );
}
