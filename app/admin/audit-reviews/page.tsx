"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { getTierById } from "@/lib/tiers";

const TIER_COLORS: Record<number, string> = {
  1: "bg-gray-200 text-gray-800",
  2: "bg-green-200 text-green-800",
  3: "bg-blue-200 text-blue-800",
  4: "bg-purple-200 text-purple-800",
  5: "bg-orange-200 text-orange-800",
};

const RESULT_COLORS: Record<string, string> = {
  APPROVED: "bg-green-200 text-green-800",
  RETURNED: "bg-orange-200 text-orange-800",
  REJECTED: "bg-red-200 text-red-800",
};

interface Reviewer {
  id: string;
  name: string | null;
  image: string | null;
}

interface ReviewItem {
  id: string;
  source?: "project_review_action" | "submission_review";
  result: string;
  feedback: string;
  reason: string | null;
  createdAt: string;
  invalidated: boolean;
  isAdminReview: boolean;
  isFirstPass?: boolean;
  reviewer: Reviewer;
  stage: string;
  frozenWorkUnits: number | null;
  frozenTier: number | null;
  frozenFundingAmount: number | null;
  frozenEntryCount: number | null;
  frozenReviewerNote: string | null;
  tierOverride: number | null;
  grantOverride: number | null;
  workUnitsOverride: number | null;
  categoryOverride: string | null;
  paidAt: string | null;
  submissionNotes: string | null;
  preReviewed: boolean | null;
  project: {
    id: string;
    title: string;
    tier: number | null;
    coverImage: string | null;
    author: { id: string; name: string | null; image: string | null };
    totalHours: number;
    bomCost: number;
    costPerHour: number;
    bitsPerHour: number | null;
    tierBits: number;
    entryCount: number;
    deletedAt: string | null;
  };
}

interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export default function AuditReviewsPage() {
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [reviewers, setReviewers] = useState<Reviewer[]>([]);
  const [loading, setLoading] = useState(true);

  const [reviewerFilter, setReviewerFilter] = useState("");
  const [resultFilter, setResultFilter] = useState("");
  const [stageFilter, setStageFilter] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [zeroGrant, setZeroGrant] = useState(false);
  const [page, setPage] = useState(1);

  const fetchReviews = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.set("page", page.toString());
      if (reviewerFilter) params.set("reviewer", reviewerFilter);
      if (resultFilter) params.set("result", resultFilter);
      if (stageFilter) params.set("stage", stageFilter);
      if (startDate) params.set("startDate", startDate);
      if (endDate) params.set("endDate", endDate);
      if (search) params.set("search", search);
      if (zeroGrant) params.set("zeroGrant", "true");

      const res = await fetch(`/api/admin/audit-reviews?${params}`);
      if (res.ok) {
        const data = await res.json();
        setReviews(data.reviews);
        setPagination(data.pagination);
        setReviewers(data.reviewers);
      }
    } catch (error) {
      console.error("Failed to fetch reviews:", error);
    } finally {
      setLoading(false);
    }
  }, [page, reviewerFilter, resultFilter, stageFilter, startDate, endDate, search, zeroGrant]);

  useEffect(() => {
    fetchReviews();
  }, [fetchReviews]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setSearch(searchInput);
    setPage(1);
  };

  const hasFilters =
    reviewerFilter || resultFilter || stageFilter || startDate || endDate || search || zeroGrant;

  return (
    <>
      {/* Filters */}
      <div className="mb-6 space-y-4">
        {/* Result filter buttons + stage filter */}
        <div className="flex flex-col lg:flex-row gap-4 items-start lg:items-center justify-between">
          <div className="flex gap-2 flex-wrap">
            {/* Result filters */}
            {["", "APPROVED", "RETURNED", "REJECTED"].map((val) => (
              <button
                key={val}
                onClick={() => {
                  setResultFilter(val);
                  setPage(1);
                }}
                className={`px-3 py-1.5 text-xs uppercase tracking-wider border cursor-pointer ${
                  resultFilter === val
                    ? "border-orange-500 text-orange-500 bg-orange-500/10"
                    : "border-cream-500/20 text-cream-50 hover:border-orange-500"
                }`}
              >
                {val || "All"}
              </button>
            ))}

            <span className="border-l border-cream-500/20 mx-1" />

            {/* Stage filters */}
            {["", "DESIGN", "BUILD"].map((val) => (
              <button
                key={`stage-${val}`}
                onClick={() => {
                  setStageFilter(val);
                  setPage(1);
                }}
                className={`px-3 py-1.5 text-xs uppercase tracking-wider border cursor-pointer ${
                  stageFilter === val
                    ? "border-orange-500 text-orange-500 bg-orange-500/10"
                    : "border-cream-500/20 text-cream-50 hover:border-orange-500"
                }`}
              >
                {val || "All Stages"}
              </button>
            ))}

            <span className="border-l border-cream-500/20 mx-1" />

            <button
              onClick={() => {
                setZeroGrant(!zeroGrant);
                setPage(1);
              }}
              className={`px-3 py-1.5 text-xs uppercase tracking-wider border cursor-pointer ${
                zeroGrant
                  ? "border-orange-500 text-orange-500 bg-orange-500/10"
                  : "border-cream-500/20 text-cream-50 hover:border-orange-500"
              }`}
            >
              $0 Grant
            </button>
          </div>

          <p className="text-cream-50 text-sm uppercase">
            {pagination?.total ?? 0} review{(pagination?.total ?? 0) !== 1 ? "s" : ""}
          </p>
        </div>

        {/* Second row: reviewer dropdown, dates, search */}
        <div className="flex flex-col sm:flex-row gap-3 flex-wrap">
          <select
            value={reviewerFilter}
            onChange={(e) => {
              setReviewerFilter(e.target.value);
              setPage(1);
            }}
            className="bg-brown-800 border-2 border-cream-500/20 px-4 py-2 text-cream-50 focus:border-orange-500 focus:outline-none text-sm"
          >
            <option value="">All Reviewers</option>
            {reviewers.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name || r.id}
              </option>
            ))}
          </select>
          <input
            type="date"
            value={startDate}
            onChange={(e) => {
              setStartDate(e.target.value);
              setPage(1);
            }}
            className="bg-brown-800 border-2 border-cream-500/20 px-4 py-2 text-cream-50 focus:border-orange-500 focus:outline-none text-sm"
          />
          <input
            type="date"
            value={endDate}
            onChange={(e) => {
              setEndDate(e.target.value);
              setPage(1);
            }}
            className="bg-brown-800 border-2 border-cream-500/20 px-4 py-2 text-cream-50 focus:border-orange-500 focus:outline-none text-sm"
          />
          <form onSubmit={handleSearch} className="flex gap-2">
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search project title..."
              className="px-3 py-2 text-sm border-2 border-cream-500/20 bg-brown-800 text-cream-50 placeholder:text-cream-300 focus:outline-none focus:border-orange-500 w-56"
            />
            <button
              type="submit"
              className="px-3 py-2 text-xs uppercase tracking-wider border border-orange-500 text-orange-500 hover:bg-orange-500/10 cursor-pointer"
            >
              Search
            </button>
          </form>
          {hasFilters && (
            <button
              onClick={() => {
                setReviewerFilter("");
                setResultFilter("");
                setStageFilter("");
                setStartDate("");
                setEndDate("");
                setSearch("");
                setSearchInput("");
                setZeroGrant(false);
                setPage(1);
              }}
              className="px-4 py-2 text-sm uppercase text-cream-50 hover:text-orange-500 transition-colors cursor-pointer"
            >
              Clear All
            </button>
          )}
        </div>
      </div>

      {/* Review Cards */}
      {loading ? (
        <div className="text-center py-8">
          <p className="text-cream-50">Loading reviews...</p>
        </div>
      ) : reviews.length === 0 ? (
        <div className="bg-brown-800 border-2 border-cream-500/20 p-8 text-center">
          <p className="text-cream-50">No reviews found</p>
        </div>
      ) : (
        <>
          <div className="space-y-4">
            {reviews.map((review) => {
              const tierInfo = review.project.tier ? getTierById(review.project.tier) : null;

              return (
                <Link
                  key={review.id}
                  href={`/admin/audit-reviews/${review.project.id}`}
                  className={`block bg-brown-800 border-2 border-cream-500/20 p-4 hover:border-orange-500 transition-colors ${
                    review.invalidated ? "opacity-50" : ""
                  }`}
                >
                  {/* Header row */}
                  <div className="flex items-center gap-3 mb-3 flex-wrap">
                    <div className="flex items-center gap-2">
                      {review.reviewer.image && (
                        <img src={review.reviewer.image} alt="" className="w-6 h-6 rounded-full" />
                      )}
                      <span className="text-cream-50 text-sm font-medium">
                        {review.reviewer.name || "Unknown"}
                      </span>
                    </div>
                    <span
                      className={`text-xs uppercase px-2 py-0.5 ${RESULT_COLORS[review.result] || ""}`}
                    >
                      {review.result}
                    </span>
                    <span
                      className={`text-xs uppercase px-2 py-0.5 ${
                        review.stage === "DESIGN"
                          ? "bg-blue-100 text-blue-800"
                          : "bg-green-100 text-green-800"
                      }`}
                    >
                      {review.stage}
                    </span>
                    {review.isFirstPass ? (
                      <span
                        className="text-xs uppercase px-2 py-0.5 bg-cyan-100 text-cyan-800"
                        title="Non-admin first-pass review (does not finalize the project)"
                      >
                        First-pass
                      </span>
                    ) : (
                      review.isAdminReview && (
                        <span className="text-xs uppercase px-2 py-0.5 bg-purple-100 text-purple-800">
                          Admin
                        </span>
                      )
                    )}
                    {review.source === "submission_review" && !review.isFirstPass && (
                      <span
                        className="text-xs uppercase px-2 py-0.5 bg-indigo-100 text-indigo-800"
                        title="Admin review recorded against the submission"
                      >
                        Submission review
                      </span>
                    )}
                    {review.invalidated && (
                      <span className="text-xs uppercase px-2 py-0.5 bg-red-100 text-red-800">
                        Invalidated
                      </span>
                    )}
                    {review.project.deletedAt && (
                      <span
                        className="text-xs uppercase px-2 py-0.5 bg-red-100 text-red-800"
                        title={`Project soft-deleted ${new Date(review.project.deletedAt).toLocaleString()}`}
                      >
                        Deleted
                      </span>
                    )}
                    <span className="text-cream-50 text-xs ml-auto">
                      {new Date(review.createdAt).toLocaleString("en-US", {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  </div>

                  {/* Project overview bar */}
                  <div className="flex items-center gap-3 mb-3 flex-wrap text-sm">
                    {review.project.coverImage && (
                      <img
                        src={review.project.coverImage}
                        alt=""
                        className="w-8 h-8 object-cover border border-cream-500/20"
                      />
                    )}
                    <span className="text-cream-50 font-medium">{review.project.title}</span>
                    <span className="text-cream-200">by</span>
                    <span className="text-cream-50">{review.project.author.name || "Unknown"}</span>
                    {tierInfo && (
                      <span className={`text-xs px-2 py-0.5 ${TIER_COLORS[tierInfo.id] || ""}`}>
                        T{tierInfo.id} ({tierInfo.bits}b)
                      </span>
                    )}
                    <span className="text-cream-50">{review.project.totalHours}h</span>
                    <span className="text-cream-50">${review.project.bomCost.toFixed(2)} BOM</span>
                    {review.project.costPerHour > 0 && (
                      <span className="text-cream-50">
                        ${review.project.costPerHour.toFixed(2)}/h
                      </span>
                    )}
                    {review.project.bitsPerHour !== null && (
                      <span className="text-orange-500">{review.project.bitsPerHour} bits/h</span>
                    )}
                    <span className="text-cream-200">{review.project.entryCount} entries</span>
                  </div>

                  {/* Feedback */}
                  <div className="mb-2">
                    <p className="text-cream-50 text-sm whitespace-pre-wrap">{review.feedback}</p>
                  </div>

                  {/* Internal reason */}
                  {review.reason && (
                    <div className="mb-2">
                      <span className="text-cream-200 text-xs uppercase">Internal: </span>
                      <span className="text-cream-200 text-sm whitespace-pre-wrap">
                        {review.reason}
                      </span>
                    </div>
                  )}

                  {/* Submission-level notes */}
                  {review.submissionNotes && (
                    <div className="mb-2">
                      <span className="text-cream-200 text-xs uppercase">Submission notes: </span>
                      <span className="text-cream-200 text-sm whitespace-pre-wrap">
                        {review.submissionNotes}
                      </span>
                    </div>
                  )}

                  {/* Frozen snapshot at review time */}
                  {(review.frozenWorkUnits !== null ||
                    review.frozenTier !== null ||
                    review.frozenFundingAmount !== null ||
                    review.frozenEntryCount !== null ||
                    review.frozenReviewerNote) && (
                    <div className="flex gap-2 flex-wrap mb-2">
                      {review.frozenWorkUnits !== null && (
                        <span className="text-xs px-2 py-0.5 bg-brown-900 text-cream-200">
                          Frozen hours: {review.frozenWorkUnits}h
                        </span>
                      )}
                      {review.frozenTier !== null && (
                        <span className="text-xs px-2 py-0.5 bg-brown-900 text-cream-200">
                          Frozen tier: {review.frozenTier}
                        </span>
                      )}
                      {review.frozenFundingAmount !== null && (
                        <span className="text-xs px-2 py-0.5 bg-brown-900 text-cream-200">
                          Frozen funding: ${review.frozenFundingAmount}
                        </span>
                      )}
                      {review.frozenEntryCount !== null && (
                        <span className="text-xs px-2 py-0.5 bg-brown-900 text-cream-200">
                          Frozen entries: {review.frozenEntryCount}
                        </span>
                      )}
                      {review.frozenReviewerNote && (
                        <span
                          className="text-xs px-2 py-0.5 bg-brown-900 text-cream-200"
                          title={review.frozenReviewerNote}
                        >
                          Reviewer note snapshot
                        </span>
                      )}
                    </div>
                  )}

                  {/* Overrides */}
                  {(review.tierOverride !== null ||
                    review.grantOverride !== null ||
                    review.workUnitsOverride !== null ||
                    review.categoryOverride) && (
                    <div className="flex gap-2 flex-wrap">
                      {review.tierOverride !== null && (
                        <span className="text-xs px-2 py-0.5 bg-yellow-100 text-yellow-800">
                          Tier override: {review.tierOverride}
                        </span>
                      )}
                      {review.grantOverride !== null && (
                        <span className="text-xs px-2 py-0.5 bg-yellow-100 text-yellow-800">
                          Grant override: {review.grantOverride}b
                        </span>
                      )}
                      {review.workUnitsOverride !== null && (
                        <span className="text-xs px-2 py-0.5 bg-yellow-100 text-yellow-800">
                          Hours override: {review.workUnitsOverride}h
                        </span>
                      )}
                      {review.categoryOverride && (
                        <span className="text-xs px-2 py-0.5 bg-yellow-100 text-yellow-800">
                          Category override: {review.categoryOverride}
                        </span>
                      )}
                    </div>
                  )}

                  {(review.preReviewed || review.paidAt) && (
                    <div className="flex gap-2 flex-wrap mt-2">
                      {review.preReviewed && (
                        <span className="text-xs px-2 py-0.5 bg-blue-100 text-blue-800">
                          Pre-reviewed
                        </span>
                      )}
                      {review.paidAt && (
                        <span className="text-xs px-2 py-0.5 bg-green-100 text-green-800">
                          Paid{" "}
                          {new Date(review.paidAt).toLocaleDateString("en-US", {
                            month: "short",
                            day: "numeric",
                            year: "numeric",
                          })}
                        </span>
                      )}
                    </div>
                  )}
                </Link>
              );
            })}
          </div>

          {/* Pagination */}
          {pagination && pagination.totalPages > 1 && (
            <div className="mt-6 flex items-center justify-center gap-2">
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page <= 1}
                className="px-3 py-1.5 text-xs uppercase border border-cream-500/20 text-cream-50 hover:border-orange-500 disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed"
              >
                Prev
              </button>
              <span className="text-sm text-cream-50">
                Page {pagination.page} of {pagination.totalPages}
              </span>
              <button
                onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
                disabled={page >= pagination.totalPages}
                className="px-3 py-1.5 text-xs uppercase border border-cream-500/20 text-cream-50 hover:border-orange-500 disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed"
              >
                Next
              </button>
            </div>
          )}
        </>
      )}
    </>
  );
}
