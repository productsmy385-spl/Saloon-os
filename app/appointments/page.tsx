import {requireTenantAccess} from "@/lib/tenant-access";
import AppointmentWorkspace from "./appointment-workspace";
export default async function Appointments(){await requireTenantAccess("appointments:read");return <AppointmentWorkspace/>}
