import { Injectable } from '@nestjs/common';
import {
  AnalyticsEventType,
  AvailabilityStatus,
  EnquiryStatus,
  ListingStatus,
  Prisma,
} from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { type DateRange, median } from './range.js';

const MINUTE_MS = 60_000;
const DAY_MS = 86_400_000;
const PRICE_BANDS = [
  { label: 'Under $10,000', min: 0, max: 10_000 },
  { label: '$10,000–19,999', min: 10_000, max: 20_000 },
  { label: '$20,000–39,999', min: 20_000, max: 40_000 },
  { label: '$40,000 and over', min: 40_000, max: Number.MAX_SAFE_INTEGER },
];

const round = (n: number | null, places = 1) =>
  n === null ? null : Math.round(n * 10 ** places) / 10 ** places;

/**
 * Dashboard analytics (API spec §10, FR-016, ANA-001 to ANA-005, ANA-007). Clicks and views
 * come only from analytics_events, never from enquiries (BR-013).
 */
@Injectable()
export class ReportsService {
  constructor(private readonly prisma: PrismaService) {}

  /** ANA-007 and the PRD §8 success metrics. */
  async overview(range: DateRange) {
    const inRange = { gte: range.start, lt: range.end };
    const [published, reserved, enquiries, swapEnquiries, events, visits, firstResponses, sales] =
      await Promise.all([
        this.prisma.vehicle.count({
          where: {
            listingStatus: ListingStatus.PUBLISHED,
            availabilityStatus: { not: AvailabilityStatus.SOLD },
          },
        }),
        this.prisma.vehicle.count({
          where: {
            availabilityStatus: AvailabilityStatus.RESERVED,
            listingStatus: { not: ListingStatus.ARCHIVED },
          },
        }),
        this.prisma.enquiry.count({ where: { createdAt: inRange } }),
        this.prisma.enquiry.count({ where: { createdAt: inRange, hasSwapVehicle: true } }),
        this.prisma.analyticsEvent.groupBy({
          by: ['type'],
          where: { createdAt: inRange },
          _count: { _all: true },
        }),
        this.visits(range),
        this.prisma.enquiry.findMany({
          where: { createdAt: inRange, contactedAt: { not: null } },
          select: { createdAt: true, contactedAt: true },
        }),
        this.prisma.vehicle.findMany({
          where: { soldAt: inRange, availabilityStatus: AvailabilityStatus.SOLD },
          select: { soldAt: true, publishedAt: true, soldEnquiryId: true },
        }),
      ]);

    const eventCount = (type: AnalyticsEventType) =>
      events.find((e) => e.type === type)?._count._all ?? 0;
    const linkedSales = sales.filter((s) => s.soldEnquiryId).length;
    const responseMinutes = firstResponses.map(
      (e) => (e.contactedAt!.getTime() - e.createdAt.getTime()) / MINUTE_MS,
    );
    const daysToSell = sales
      .filter((s) => s.publishedAt)
      .map((s) => (s.soldAt!.getTime() - s.publishedAt!.getTime()) / DAY_MS);

    return {
      range: { from: range.from, to: range.to },
      vehicles: { onSale: published, reserved, soldInRange: sales.length },
      enquiries: {
        total: enquiries,
        withSwap: swapEnquiries,
        swapShare: enquiries ? round(swapEnquiries / enquiries, 3) : null,
      },
      // BR-013: from analytics events only.
      vehicleViews: eventCount(AnalyticsEventType.VEHICLE_VIEW),
      whatsappClicks: eventCount(AnalyticsEventType.WHATSAPP_CLICK),
      phoneClicks: eventCount(AnalyticsEventType.PHONE_CLICK),
      visits,
      salesLinkedToEnquiries: linkedSales,
      conversionRate: enquiries ? round(linkedSales / enquiries, 3) : null,
      medianFirstResponseMinutes: round(median(responseMinutes), 0),
      medianDaysToSell: round(median(daysToSell), 1),
    };
  }

  /** ANA-001: what's in stock now, plus sales in the range. */
  async inventory(range: DateRange) {
    const notArchived = { listingStatus: { not: ListingStatus.ARCHIVED } };
    const onSale = {
      listingStatus: ListingStatus.PUBLISHED,
      availabilityStatus: { not: AvailabilityStatus.SOLD },
    };
    const [byListing, byAvailability, byCategory, byMake, byCondition, prices, sold, stockAges] =
      await Promise.all([
        this.prisma.vehicle.groupBy({ by: ['listingStatus'], _count: { _all: true } }),
        this.prisma.vehicle.groupBy({
          by: ['availabilityStatus'],
          where: notArchived,
          _count: { _all: true },
        }),
        this.prisma.vehicle.groupBy({ by: ['categoryId'], where: onSale, _count: { _all: true } }),
        this.prisma.vehicle.groupBy({ by: ['makeId'], where: onSale, _count: { _all: true } }),
        this.prisma.vehicle.groupBy({ by: ['condition'], where: onSale, _count: { _all: true } }),
        this.prisma.vehicle.findMany({ where: onSale, select: { price: true } }),
        this.prisma.vehicle.count({
          where: {
            soldAt: { gte: range.start, lt: range.end },
            availabilityStatus: AvailabilityStatus.SOLD,
          },
        }),
        this.prisma.vehicle.findMany({
          where: { ...onSale, publishedAt: { not: null } },
          select: { publishedAt: true },
        }),
      ]);
    const [categories, makes] = await Promise.all([
      this.prisma.vehicleCategory.findMany({ select: { id: true, name: true } }),
      this.prisma.vehicleMake.findMany({ select: { id: true, name: true } }),
    ]);
    const name = (list: { id: string; name: string }[], id: string) =>
      list.find((x) => x.id === id)?.name ?? 'Unknown';
    const sorted = <T extends { count: number }>(rows: T[]) =>
      rows.sort((a, b) => b.count - a.count);
    const amounts = prices.map((p) => p.price.toNumber());
    const now = Date.now();

    return {
      range: { from: range.from, to: range.to },
      byListingStatus: byListing.map((r) => ({ key: r.listingStatus, count: r._count._all })),
      byAvailability: byAvailability.map((r) => ({
        key: r.availabilityStatus,
        count: r._count._all,
      })),
      onSale: {
        total: amounts.length,
        byCategory: sorted(
          byCategory.map((r) => ({ label: name(categories, r.categoryId), count: r._count._all })),
        ),
        byMake: sorted(byMake.map((r) => ({ label: name(makes, r.makeId), count: r._count._all }))),
        byCondition: sorted(byCondition.map((r) => ({ key: r.condition, count: r._count._all }))),
        byPrice: PRICE_BANDS.map((band) => ({
          label: band.label,
          count: amounts.filter((a) => a >= band.min && a < band.max).length,
        })),
        medianPrice: median(amounts),
        medianDaysListed: round(
          median(stockAges.map((v) => (now - v.publishedAt!.getTime()) / DAY_MS)),
          0,
        ),
      },
      soldInRange: sold,
    };
  }

  /** ANA-002: enquiries over time, by type, status and vehicle, and swap interest. */
  async enquiries(range: DateRange) {
    const where = { createdAt: { gte: range.start, lt: range.end } };
    const [series, byType, byStatus, byVehicle, swap] = await Promise.all([
      this.series(
        range,
        Prisma.sql`SELECT created_at AS at FROM enquiries WHERE created_at >= ${range.start} AND created_at < ${range.end}`,
      ),
      this.prisma.enquiry.groupBy({ by: ['enquiryType'], where, _count: { _all: true } }),
      this.prisma.enquiry.groupBy({ by: ['status'], where, _count: { _all: true } }),
      this.prisma.enquiry.groupBy({
        by: ['vehicleId'],
        where: { ...where, vehicleId: { not: null } },
        _count: { _all: true },
        orderBy: { _count: { vehicleId: 'desc' } },
        take: 10,
      }),
      this.prisma.enquiry.count({ where: { ...where, hasSwapVehicle: true } }),
    ]);
    const vehicles = await this.prisma.vehicle.findMany({
      where: { id: { in: byVehicle.map((r) => r.vehicleId!) } },
      select: { id: true, title: true, stockNumber: true },
    });
    return {
      range: { from: range.from, to: range.to },
      bucket: range.bucket,
      series,
      byType: byType
        .map((r) => ({ key: r.enquiryType, count: r._count._all }))
        .sort((a, b) => b.count - a.count),
      byStatus: byStatus.map((r) => ({ key: r.status, count: r._count._all })),
      byVehicle: byVehicle.map((r) => ({
        vehicle: vehicles.find((v) => v.id === r.vehicleId) ?? null,
        count: r._count._all,
      })),
      swapInterest: swap,
    };
  }

  /** ANA-003: where enquiries come from, and how many of each converted. */
  async sources(range: DateRange) {
    const where = { createdAt: { gte: range.start, lt: range.end } };
    const [all, converted, whatsappClicks] = await Promise.all([
      this.prisma.enquiry.groupBy({ by: ['source'], where, _count: { _all: true } }),
      this.prisma.enquiry.groupBy({
        by: ['source'],
        where: { ...where, OR: [{ status: EnquiryStatus.CONVERTED }, { saleOf: { isNot: null } }] },
        _count: { _all: true },
      }),
      this.prisma.analyticsEvent.groupBy({
        by: ['placement'],
        where: { ...where, type: AnalyticsEventType.WHATSAPP_CLICK },
        _count: { _all: true },
      }),
    ]);
    return {
      range: { from: range.from, to: range.to },
      enquiries: all
        .map((r) => ({
          key: r.source,
          count: r._count._all,
          converted: converted.find((c) => c.source === r.source)?._count._all ?? 0,
        }))
        .sort((a, b) => b.count - a.count),
      // Clicks are not enquiries (BR-013); shown alongside so the two can be compared.
      whatsappClicksByPlacement: whatsappClicks
        .map((r) => ({ key: r.placement ?? 'UNKNOWN', count: r._count._all }))
        .sort((a, b) => b.count - a.count),
    };
  }

  /** ANA-004: the vehicles that get attention, by views, WhatsApp clicks and enquiries. */
  async popularVehicles(range: DateRange, limit = 10) {
    const rows = await this.prisma.$queryRaw<
      { vehicle_id: string; views: bigint; whatsapp: bigint; phone: bigint }[]
    >`
      SELECT vehicle_id,
             COUNT(*) FILTER (WHERE type = 'VEHICLE_VIEW') AS views,
             COUNT(*) FILTER (WHERE type = 'WHATSAPP_CLICK') AS whatsapp,
             COUNT(*) FILTER (WHERE type = 'PHONE_CLICK') AS phone
      FROM analytics_events
      WHERE vehicle_id IS NOT NULL AND created_at >= ${range.start} AND created_at < ${range.end}
      GROUP BY vehicle_id`;
    const enquiryCounts = await this.prisma.enquiry.groupBy({
      by: ['vehicleId'],
      where: { vehicleId: { not: null }, createdAt: { gte: range.start, lt: range.end } },
      _count: { _all: true },
    });

    const ids = new Set([
      ...rows.map((r) => r.vehicle_id),
      ...enquiryCounts.map((e) => e.vehicleId!),
    ]);
    const vehicles = await this.prisma.vehicle.findMany({
      where: { id: { in: [...ids] } },
      select: {
        id: true,
        title: true,
        stockNumber: true,
        listingStatus: true,
        availabilityStatus: true,
        price: true,
      },
    });
    return {
      range: { from: range.from, to: range.to },
      vehicles: vehicles
        .map((v) => {
          const r = rows.find((row) => row.vehicle_id === v.id);
          return {
            id: v.id,
            title: v.title,
            stockNumber: v.stockNumber,
            listingStatus: v.listingStatus,
            availabilityStatus: v.availabilityStatus,
            price: v.price.toNumber(),
            views: Number(r?.views ?? 0),
            whatsappClicks: Number(r?.whatsapp ?? 0),
            phoneClicks: Number(r?.phone ?? 0),
            enquiries: enquiryCounts.find((e) => e.vehicleId === v.id)?._count._all ?? 0,
          };
        })
        .sort(
          (a, b) =>
            b.views - a.views || b.enquiries - a.enquiries || b.whatsappClicks - a.whatsappClicks,
        )
        .slice(0, limit),
    };
  }

  /** Daily visitors, summed: hashes rotate daily (AM-11), so a visitor can't be followed across days. */
  private async visits(range: DateRange): Promise<number> {
    const [row] = await this.prisma.$queryRaw<{ visits: bigint }[]>`
      SELECT COUNT(*) AS visits FROM (
        SELECT DISTINCT date_trunc('day', created_at), session_hash
        FROM analytics_events
        WHERE created_at >= ${range.start} AND created_at < ${range.end}
      ) AS daily`;
    return Number(row?.visits ?? 0);
  }

  /** Counts per day (or week), with empty buckets filled in so charts have no gaps. */
  private async series(range: DateRange, source: Prisma.Sql) {
    const unit = range.bucket === 'week' ? Prisma.sql`'week'` : Prisma.sql`'day'`;
    const rows = await this.prisma.$queryRaw<{ bucket: Date; count: bigint }[]>`
      SELECT date_trunc(${unit}, at) AS bucket, COUNT(*) AS count
      FROM (${source}) AS s GROUP BY 1 ORDER BY 1`;
    const counts = new Map(
      rows.map((r) => [
        new Date(`${r.bucket.toISOString().slice(0, 10)}T00:00:00Z`).getTime(),
        Number(r.count),
      ]),
    );

    const points: { date: string; count: number }[] = [];
    const step = range.bucket === 'week' ? 7 * DAY_MS : DAY_MS;
    let cursor = range.start.getTime();
    if (range.bucket === 'week') {
      const day = (range.start.getUTCDay() + 6) % 7; // Monday = 0, as date_trunc('week')
      cursor -= day * DAY_MS;
    }
    for (; cursor < range.end.getTime(); cursor += step) {
      points.push({
        date: new Date(cursor).toISOString().slice(0, 10),
        count: counts.get(cursor) ?? 0,
      });
    }
    return points;
  }
}
