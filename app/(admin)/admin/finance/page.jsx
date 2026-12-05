/**
 * platform finance and revenue console — app/(admin)/admin/finance/page.jsx
 *
 * executive billing dashboard displaying gross platform sales, 70/30 creator
 * payout allocations, active $3.99 monthly pass MRR, and refund controls.
 */

import { Suspense } from "react"
import Link from "next/link"
import { connection } from "next/server"
import { requirePermission } from "@/lib/auth/permissions"
import {
    PERMISSIONS,
    hasPermission,
} from "@/lib/constants/roles"
import { ROUTES } from "@/lib/constants/routes"
import { getAdminFinanceMetrics } from "@/lib/admin/analytics"
import {
    formatIntegerCount,
    formatMonthLabel,
    formatShortDate,
    formatUsdCents,
} from "@/lib/utils/format"
import RefundPurchaseButton from "@/components/admin/refund-purchase-button"

export const instant = false

export const metadata = {
    title: "Finance & Revenue Analytics",
    description: "audit platform revenue, writer royalties, monthly passes, and refunds.",
}

/**
 * streams platform financial metrics and ledgers guarded by billing permissions.
 *
 * @returns {Promise<JSX.Element>} finance console body
 */
async function AdminFinanceContent() {
    await connection()

    const session = await requirePermission(PERMISSIONS.VIEW_PLATFORM_REVENUE)
    const roles = session.roles || []

    const canViewPayouts = hasPermission(roles, PERMISSIONS.VIEW_WRITER_PAYOUTS)
    const canIssueRefunds = hasPermission(roles, PERMISSIONS.ISSUE_REFUND)

    const finance = await getAdminFinanceMetrics()
    const { summary } = finance

    return (
        <div className="space-y-10">
            {/* financial summary kpi cards */}
            <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="rounded-xl border border-accent/25 bg-accent/5 p-5 space-y-2 shadow-2xs">
                    <p className="text-[11px] font-semibold uppercase tracking-widest text-accent">
                        Platform Earnings + MRR
                    </p>
                    <p className="font-serif text-3xl font-semibold text-foreground tabular-nums">
                        {formatUsdCents(summary.totalPlatformEarningsCents)}
                    </p>
                    <p className="text-xs text-muted">
                        Store cut {formatUsdCents(summary.platformNetCents)} + MRR {formatUsdCents(summary.estimatedMrrCents)}
                    </p>
                </div>

                <div className="rounded-xl border border-border bg-surface p-5 space-y-2 shadow-2xs">
                    <p className="text-[11px] font-semibold uppercase tracking-widest text-muted">
                        Gross Checkout Volume
                    </p>
                    <p className="font-serif text-3xl font-semibold text-foreground tabular-nums">
                        {formatUsdCents(summary.grossRevenueCents)}
                    </p>
                    <p className="text-xs text-muted">
                        {summary.bundleCount} bundles · {summary.chapterCount} chapters · {summary.couponOrdersCount} w/ coupons
                    </p>
                </div>

                <div className="rounded-xl border border-border bg-surface p-5 space-y-2 shadow-2xs">
                    <p className="text-[11px] font-semibold uppercase tracking-widest text-muted">
                        Writer Royalties (70%)
                    </p>
                    <p className="font-serif text-3xl font-semibold text-success tabular-nums">
                        {formatUsdCents(summary.writerRoyaltiesCents)}
                    </p>
                    <p className="text-xs text-muted">
                        Originals direct: {formatUsdCents(summary.platformOriginalsCents)}
                    </p>
                </div>

                <div className="rounded-xl border border-border bg-surface p-5 space-y-2 shadow-2xs">
                    <p className="text-[11px] font-semibold uppercase tracking-widest text-muted">
                        Monthly Reader Passes
                    </p>
                    <p className="font-serif text-3xl font-semibold text-foreground tabular-nums">
                        {formatIntegerCount(summary.activeSubscriptionsCount)}
                    </p>
                    <p className="text-xs text-muted">
                        Est. MRR {formatUsdCents(summary.estimatedMrrCents)} · {summary.refundedCount} refunds ({formatUsdCents(summary.refundedRevenueCents)})
                    </p>
                </div>
            </section>

            {/* monthly revenue & writer royalty breakdown */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                <section className={canViewPayouts ? "lg:col-span-5 border-t-2 border-foreground/85 pt-5 space-y-4" : "lg:col-span-12 border-t-2 border-foreground/85 pt-5 space-y-4"}>
                    <div className="space-y-1">
                        <span className="text-[11px] font-semibold uppercase tracking-widest text-accent">
                            Revenue Splits
                        </span>
                        <h2 className="font-serif text-2xl font-semibold text-foreground">
                            Monthly Checkout Breakdown
                        </h2>
                    </div>

                    {finance.monthlyRevenue.length === 0 ? (
                        <div className="rounded-xl border border-dashed border-border bg-surface p-6 text-center text-xs text-muted">
                            Completed story and chapter purchases will aggregate here by month.
                        </div>
                    ) : (
                        <div className="rounded-xl border border-border bg-surface overflow-x-auto shadow-2xs">
                            <table className="w-full text-left border-collapse text-xs">
                                <thead>
                                    <tr className="border-b border-border bg-surface-elevated/60 text-[10px] font-semibold uppercase tracking-wider text-muted">
                                        <th className="py-3 px-4">Month</th>
                                        <th className="py-3 px-3 text-right">Orders</th>
                                        <th className="py-3 px-3 text-right">Gross</th>
                                        <th className="py-3 px-3 text-right">Writers</th>
                                        <th className="py-3 px-4 text-right">Platform</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-border">
                                    {finance.monthlyRevenue.map((entry) => (
                                        <tr
                                            key={entry.month}
                                            className="hover:bg-surface-hover/50 transition-colors"
                                        >
                                            <td className="py-3 px-4 font-medium text-foreground">
                                                {formatMonthLabel(entry.month)}
                                            </td>
                                            <td className="py-3 px-3 text-right font-mono text-muted">
                                                {entry.salesCount}
                                            </td>
                                            <td className="py-3 px-3 text-right font-mono text-foreground">
                                                {formatUsdCents(entry.grossCents)}
                                            </td>
                                            <td className="py-3 px-3 text-right font-mono text-muted">
                                                {formatUsdCents(entry.writerCents)}
                                            </td>
                                            <td className="py-3 px-4 text-right font-mono font-semibold text-success">
                                                {formatUsdCents(entry.platformCents)}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </section>

                {canViewPayouts && (
                    <section className="lg:col-span-7 border-t-2 border-foreground/85 pt-5 space-y-4">
                        <div className="space-y-1">
                            <span className="text-[11px] font-semibold uppercase tracking-widest text-brass">
                                Author Royalties
                            </span>
                            <h2 className="font-serif text-2xl font-semibold text-foreground">
                                Writer Payout Allocation
                            </h2>
                        </div>

                        {finance.writerPayouts.length === 0 ? (
                            <div className="rounded-xl border border-dashed border-border bg-surface p-6 text-center text-xs text-muted">
                                No fulfilled writer story sales recorded yet.
                            </div>
                        ) : (
                            <div className="rounded-xl border border-border bg-surface overflow-x-auto shadow-2xs">
                                <table className="w-full min-w-[520px] text-left border-collapse text-xs">
                                    <thead>
                                        <tr className="border-b border-border bg-surface-elevated/60 text-[10px] font-semibold uppercase tracking-wider text-muted">
                                            <th className="py-3 px-4">Author</th>
                                            <th className="py-3 px-3 text-right">Sales</th>
                                            <th className="py-3 px-3 text-right">Gross</th>
                                            <th className="py-3 px-3 text-right">Platform 30%</th>
                                            <th className="py-3 px-4 text-right">Writer 70%</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-border">
                                        {finance.writerPayouts.map((writerRow) => (
                                            <tr
                                                key={writerRow.authorId}
                                                className="hover:bg-surface-hover/50 transition-colors"
                                            >
                                                <td className="py-3 px-4">
                                                    <p className="font-medium text-foreground">
                                                        {writerRow.name}
                                                    </p>
                                                    <p className="text-[11px] font-mono text-muted">
                                                        {writerRow.email}
                                                    </p>
                                                </td>
                                                <td className="py-3 px-3 text-right font-mono text-muted">
                                                    {writerRow.salesCount}
                                                </td>
                                                <td className="py-3 px-3 text-right font-mono text-muted">
                                                    {formatUsdCents(writerRow.grossCents)}
                                                </td>
                                                <td className="py-3 px-3 text-right font-mono text-muted">
                                                    {formatUsdCents(writerRow.platformShareCents)}
                                                </td>
                                                <td className="py-3 px-4 text-right font-mono font-semibold text-foreground">
                                                    {formatUsdCents(writerRow.writerShareCents)}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </section>
                )}
            </div>

            {/* recent platform checkout ledger with refund control */}
            <section className="border-t-2 border-foreground/85 pt-5 space-y-4">
                <div className="space-y-1">
                    <span className="text-[11px] font-semibold uppercase tracking-widest text-accent">
                        Billing Audit
                    </span>
                    <h2 className="font-serif text-2xl font-semibold text-foreground">
                        Recent Checkout Transactions
                    </h2>
                </div>

                {finance.recentTransactions.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-border bg-surface p-6 text-center text-xs text-muted">
                        No fulfilled or refunded purchases logged yet.
                    </div>
                ) : (
                    <div className="rounded-xl border border-border bg-surface overflow-x-auto shadow-2xs">
                        <table className="w-full min-w-[820px] text-left border-collapse text-xs">
                            <thead>
                                <tr className="border-b border-border bg-surface-elevated/60 text-[10px] font-semibold uppercase tracking-wider text-muted">
                                    <th className="py-3 px-4">Date</th>
                                    <th className="py-3 px-3">Work &amp; Reader</th>
                                    <th className="py-3 px-3">Coupon</th>
                                    <th className="py-3 px-3">Status</th>
                                    <th className="py-3 px-3 text-right">Paid</th>
                                    <th className="py-3 px-3 text-right">Writer / Platform</th>
                                    {canIssueRefunds && (
                                        <th className="py-3 px-4 text-right">Action</th>
                                    )}
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-border">
                                {finance.recentTransactions.map((tx) => (
                                    <tr
                                        key={tx.id}
                                        className="hover:bg-surface-hover/50 transition-colors"
                                    >
                                        <td className="py-3 px-4 text-muted whitespace-nowrap">
                                            {formatShortDate(tx.createdAt)}
                                        </td>
                                        <td className="py-3 px-3">
                                            <p className="font-medium text-foreground">
                                                {tx.storyTitle}
                                                {tx.isPlatformStory && (
                                                    <span className="ml-2 inline-flex items-center px-1.5 py-0.2 rounded text-[10px] font-semibold border border-brass/35 bg-brass-surface text-brass">
                                                        Original
                                                    </span>
                                                )}
                                            </p>
                                            <p className="text-[11px] text-muted">
                                                {tx.purchaseType === "story"
                                                    ? "Full Story Bundle"
                                                    : `Ch. ${tx.chapterNumber ?? "?"}`}
                                                {" · "}
                                                {tx.buyerName} ({tx.buyerEmail})
                                            </p>
                                        </td>
                                        <td className="py-3 px-3">
                                            {tx.couponCode ? (
                                                <span className="inline-flex items-center px-2 py-0.5 rounded font-mono text-[10px] border border-brass/35 bg-brass-surface text-brass">
                                                    {tx.couponCode} (-{tx.discountPercent}%)
                                                </span>
                                            ) : (
                                                <span className="text-muted">—</span>
                                            )}
                                        </td>
                                        <td className="py-3 px-3">
                                            <span
                                                className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold uppercase border ${
                                                    tx.status === "refunded"
                                                        ? "border-destructive/30 bg-destructive/10 text-destructive"
                                                        : "border-success/30 bg-success/10 text-success"
                                                }`}
                                            >
                                                {tx.status}
                                            </span>
                                        </td>
                                        <td className="py-3 px-3 text-right font-mono font-medium text-foreground">
                                            {formatUsdCents(tx.amountPaidCents)}
                                        </td>
                                        <td className="py-3 px-3 text-right font-mono text-muted">
                                            {formatUsdCents(tx.writerShareCents)} / {formatUsdCents(tx.platformShareCents)}
                                        </td>
                                        {canIssueRefunds && (
                                            <td className="py-3 px-4 text-right">
                                                {tx.status === "fulfilled" ? (
                                                    <RefundPurchaseButton purchaseId={tx.id} />
                                                ) : (
                                                    <span className="text-[11px] text-muted">
                                                        Refunded
                                                    </span>
                                                )}
                                            </td>
                                        )}
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </section>

            {/* monthly pass subscriptions roster */}
            <section className="border-t-2 border-foreground/85 pt-5 space-y-4">
                <div className="space-y-1">
                    <span className="text-[11px] font-semibold uppercase tracking-widest text-brass">
                        Recurring Plans
                    </span>
                    <h2 className="font-serif text-2xl font-semibold text-foreground">
                        Monthly Pass Subscribers
                    </h2>
                </div>

                {finance.subscriptions.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-border bg-surface p-6 text-center text-xs text-muted">
                        No reader pass subscriptions recorded yet.
                    </div>
                ) : (
                    <div className="rounded-xl border border-border bg-surface overflow-x-auto shadow-2xs">
                        <table className="w-full min-w-[600px] text-left border-collapse text-xs">
                            <thead>
                                <tr className="border-b border-border bg-surface-elevated/60 text-[10px] font-semibold uppercase tracking-wider text-muted">
                                    <th className="py-3 px-4">Subscriber</th>
                                    <th className="py-3 px-3">Status</th>
                                    <th className="py-3 px-3">Slots Used</th>
                                    <th className="py-3 px-4 text-right">Cycle Ends</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-border">
                                {finance.subscriptions.map((sub) => (
                                    <tr
                                        key={sub.id}
                                        className="hover:bg-surface-hover/50 transition-colors"
                                    >
                                        <td className="py-3 px-4">
                                            <p className="font-medium text-foreground">
                                                {sub.subscriberName}
                                            </p>
                                            <p className="text-[11px] font-mono text-muted">
                                                {sub.subscriberEmail}
                                            </p>
                                        </td>
                                        <td className="py-3 px-3">
                                            <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold uppercase border border-border bg-surface-elevated text-foreground-secondary">
                                                {sub.status}
                                                {sub.cancelAtPeriodEnd ? " (canceling)" : ""}
                                            </span>
                                        </td>
                                        <td className="py-3 px-3 font-mono text-muted">
                                            {sub.slotsUsed} / {sub.slotsLimit}
                                        </td>
                                        <td className="py-3 px-4 text-right text-muted">
                                            {formatShortDate(sub.currentPeriodEnd)}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </section>
        </div>
    )
}

/**
 * admin finance page wrapped in suspense boundary.
 *
 * @returns {JSX.Element} platform finance console view
 */
export default function AdminFinancePage() {
    return (
        <div className="w-full px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-t-2 border-foreground/85 pt-4 pb-2">
                <div className="space-y-1.5">
                    <span className="text-[11px] font-semibold uppercase tracking-widest text-brass">
                        Financial Operations
                    </span>
                    <h1 className="font-serif text-3xl font-semibold tracking-tight text-foreground">
                        Platform Revenue &amp; Payouts
                    </h1>
                    <p className="text-xs sm:text-sm text-muted max-w-2xl leading-relaxed">
                        Inspect direct story checkout revenue, 70/30 writer splits, active subscription pass MRR, and issue customer refunds.
                    </p>
                </div>

                <Link
                    href={ROUTES.ADMIN_ROOT}
                    className="text-xs font-semibold text-accent hover:text-accent-hover transition-colors shrink-0"
                >
                    ← Operations Overview
                </Link>
            </div>

            <Suspense
                fallback={
                    <div className="py-12 text-center text-sm text-muted">
                        Loading financial ledger...
                    </div>
                }
            >
                <AdminFinanceContent />
            </Suspense>
        </div>
    )
}
