import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { kes } from "@/lib/utils";
import { reviewPrescription } from "../actions";
import { updateRxRequest } from "../actions-more";
import { Actions, DataTable, IconAction, IconLink, ModuleHeader, Toolbar, fmtDate } from "../ui/kit";
import { AdminPagination, Badge } from "../ui/widgets";

export const metadata = { title: "Prescriptions" };
const PER = 10;

export default async function PrescriptionsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  if (sp.view === "requests") return <RequestsView sp={sp} />;
  const page = Math.max(1, Number(sp.page) || 1);
  const status = sp.status ?? "pending";
  const where: Prisma.PrescriptionWhereInput = {
    ...(status !== "all" ? { status } : {}),
    ...(sp.q ? { order: { OR: [{ number: { contains: sp.q } }, { name: { contains: sp.q } }] } } : {}),
  };
  const [total, rows] = await Promise.all([
    prisma.prescription.count({ where }),
    prisma.prescription.findMany({ where, orderBy: { createdAt: status === "pending" ? "asc" : "desc" }, skip: (page - 1) * PER, take: PER, include: { order: { include: { items: true } } } }),
  ]);

  return (
    <div>
      <ModuleHeader title="Prescription Review" />
      <Tabs current="checkout" newCount={await prisma.rxRequest.count({ where: { status: "new" } })} />
      <p className="mb-5 text-sm text-[#495057]">Orders with prescription-only medicine wait here. Approving lets the customer pay; rejecting cancels the order.</p>
      <Toolbar
        action="/admin/prescriptions"
        params={{ ...sp, status }}
        placeholder="Order no. or customer..."
        filters={[{ name: "status", label: "Status", options: [{ value: "pending", label: "Pending" }, { value: "approved", label: "Approved" }, { value: "rejected", label: "Rejected" }, { value: "all", label: "All" }] }]}
      />
      <DataTable head={["Order", "Customer", "Rx items", "Total", "Prescription", "Status", "Submitted", "Action"]} empty={!rows.length}>
        {rows.map((r) => (
          <tr key={r.id}>
            <td><Link href={`/admin/orders/${r.orderId}`} className="hover:text-[#a10fe4]">#{r.order.number}</Link></td>
            <td className="whitespace-nowrap">{r.order.name}<span className="block text-xs text-[#919eab]">0{r.order.phone.slice(3)}</span></td>
            <td className="max-w-[240px] truncate">{r.order.items.filter((i) => i.rxClass === "pom").map((i) => `${i.qty}× ${i.name}`).join(", ") || "-"}</td>
            <td className="whitespace-nowrap">{kes(r.order.total)}</td>
            <td><a href={`/api/admin/prescriptions/${r.id}`} target="_blank" className="font-semibold text-[#a10fe4] underline">Open file</a></td>
            <td><Badge tone={r.status === "approved" ? "success" : r.status === "rejected" ? "danger" : "warning"}>{r.status}</Badge>{r.reviewedBy && <span className="block text-xs text-[#919eab]">{r.reviewedBy}</span>}</td>
            <td className="whitespace-nowrap">{fmtDate(r.createdAt)}</td>
            <td>
              <Actions>
                <IconLink href={`/admin/orders/${r.orderId}`} kind="view" label="Open order" />
                {r.status === "pending" && (
                  <>
                    <IconAction action={reviewPrescription} kind="approve" label="Approve (customer can pay)" fields={{ orderId: r.orderId, decision: "approved" }} confirm="Approve this prescription? The customer will be able to pay." />
                    <IconAction action={reviewPrescription} kind="reject" label="Reject & cancel order" fields={{ orderId: r.orderId, decision: "rejected", note: "Prescription could not be approved" }} confirm="Reject this prescription and cancel the order? To add a note for the customer, open the order instead." />
                  </>
                )}
              </Actions>
            </td>
          </tr>
        ))}
      </DataTable>
      <AdminPagination base="/admin/prescriptions" params={{ ...sp, page: undefined }} page={page} pages={Math.ceil(total / PER)} />
    </div>
  );
}

function Tabs({ current, newCount }: { current: "checkout" | "requests"; newCount: number }) {
  const tab = (on: boolean) => `rounded-full px-4 py-2 text-sm font-semibold ${on ? "bg-[#a10fe4] text-white" : "bg-[#f4f6f8] text-[#212529] hover:bg-[#eceff1]"}`;
  return (
    <div className="-mt-2 mb-4 flex flex-wrap gap-2">
      <Link href="/admin/prescriptions" className={tab(current === "checkout")}>Checkout prescriptions</Link>
      <Link href="/admin/prescriptions?view=requests" className={tab(current === "requests")}>
        Upload requests{newCount > 0 && <span className="ml-2 rounded-full bg-[#cb0233] px-2 py-0.5 text-xs text-white">{newCount}</span>}
      </Link>
    </div>
  );
}

/** Prescriptions sent from the shop's "Upload Prescription" page (no order yet): call the customer back. */
async function RequestsView({ sp }: { sp: Record<string, string | undefined> }) {
  const page = Math.max(1, Number(sp.page) || 1);
  const status = sp.status ?? "new";
  const where: Prisma.RxRequestWhereInput = {
    ...(status !== "all" ? { status } : {}),
    ...(sp.q ? { OR: [{ name: { contains: sp.q } }, { phone: { contains: sp.q.replace(/^0/, "") } }, { user: { email: { contains: sp.q.toLowerCase() } } }] } : {}),
  };
  const [total, rows, newCount] = await Promise.all([
    prisma.rxRequest.count({ where }),
    prisma.rxRequest.findMany({ where, orderBy: { createdAt: status === "new" ? "asc" : "desc" }, skip: (page - 1) * PER, take: PER, include: { user: { select: { email: true } } } }),
    prisma.rxRequest.count({ where: { status: "new" } }),
  ]);
  return (
    <div>
      <ModuleHeader title="Prescription Review" />
      <Tabs current="requests" newCount={newCount} />
      <p className="mb-5 text-sm text-[#495057]">Prescriptions customers uploaded without an order. Call the customer with a quote, then mark it contacted; close it once the order is placed or no longer needed.</p>
      <Toolbar
        action="/admin/prescriptions"
        params={{ ...sp, status }}
        placeholder="Name, phone or email..."
        filters={[{ name: "status", label: "Status", options: [{ value: "new", label: "New" }, { value: "contacted", label: "Contacted" }, { value: "closed", label: "Closed" }, { value: "all", label: "All" }] }]}
      />
      <DataTable head={["#", "Customer", "Phone", "Note", "Prescription", "Status", "Received", "Action"]} empty={!rows.length}>
        {rows.map((r) => (
          <tr key={r.id}>
            <td>{r.id}</td>
            <td className="whitespace-nowrap">{r.name}<span className="block text-xs text-[#919eab]">{r.user.email}</span></td>
            <td className="whitespace-nowrap"><a href={`tel:+${r.phone}`} className="hover:text-[#a10fe4]">0{r.phone.slice(3)}</a></td>
            <td className="max-w-[260px] whitespace-normal text-sm">{r.note || "-"}{r.staffNote && <span className="mt-1 block text-xs text-[#919eab]">Staff: {r.staffNote}</span>}</td>
            <td><a href={`/api/admin/rx-requests/${r.id}`} target="_blank" className="font-semibold text-[#a10fe4] underline">Open file</a></td>
            <td><Badge tone={r.status === "closed" ? "success" : r.status === "contacted" ? "info" : "warning"}>{r.status}</Badge>{r.handledBy && <span className="block text-xs text-[#919eab]">{r.handledBy}</span>}</td>
            <td className="whitespace-nowrap">{fmtDate(r.createdAt)}</td>
            <td>
              <Actions>
                {r.status === "new" && <IconAction action={updateRxRequest} kind="approve" label="Mark contacted (called the customer)" fields={{ id: r.id, status: "contacted" }} />}
                {r.status !== "closed" && <IconAction action={updateRxRequest} kind="reject" label="Close (order placed or not needed)" fields={{ id: r.id, status: "closed" }} confirm="Close this prescription request?" />}
              </Actions>
            </td>
          </tr>
        ))}
      </DataTable>
      <AdminPagination base="/admin/prescriptions" params={{ ...sp, page: undefined }} page={page} pages={Math.ceil(total / PER)} />
    </div>
  );
}
