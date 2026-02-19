'use client';

import Icon from '@/components/Icon';

const ROWS_OPTIONS = [25, 50, 100];

/**
 * Pagination: rows per page, "Showing X–Y of Z", −5 / prev / next / +5 (chevrons).
 */
export default function Pagination({
  totalItems,
  pageSize,
  currentPage,
  onPageChange,
  onPageSizeChange,
  className = '',
  showRowsPerPage = true,
}) {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.max(1, Math.min(currentPage, totalPages));
  const start = totalItems === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const end = Math.min(safePage * pageSize, totalItems);

  const handleSizeChange = (e) => {
    onPageSizeChange(Number(e.target.value));
    onPageChange(1);
  };

  const prev5 = Math.max(1, safePage - 5);
  const next5 = Math.min(totalPages, safePage + 5);

  return (
    <div className={`flex flex-wrap items-center justify-between gap-3 py-3 px-4 border-t border-gray-200 bg-gray-50/80 ${className}`}>
      <div className="flex items-center gap-3">
        {showRowsPerPage && (
          <>
            <span className="text-sm text-gray-600">Rows per page</span>
            <select
              value={pageSize}
              onChange={handleSizeChange}
              className="input-field py-1.5 px-2 text-sm w-20"
              aria-label="Rows per page"
            >
              {ROWS_OPTIONS.map((n) => (
                <option key={n} value={n}>{n}</option>
              ))}
            </select>
          </>
        )}
        <span className="text-sm text-gray-500 whitespace-nowrap">
          Showing {start}–{end} of {totalItems}
        </span>
      </div>
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => onPageChange(prev5)}
          disabled={safePage <= 1}
          className="p-2 rounded-lg border border-gray-300 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-0.5"
          aria-label="Previous 5 pages"
          title="Previous 5 pages"
        >
          <Icon name="chevron-left" className="w-4 h-4" />
          <Icon name="chevron-left" className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => onPageChange(safePage - 1)}
          disabled={safePage <= 1}
          className="p-2 rounded-lg border border-gray-300 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
          aria-label="Previous page"
          title="Previous"
        >
          <Icon name="chevron-left" className="w-4 h-4" />
        </button>
        <span className="text-sm text-gray-600 min-w-[4rem] text-center px-2">
          {safePage} / {totalPages}
        </span>
        <button
          type="button"
          onClick={() => onPageChange(safePage + 1)}
          disabled={safePage >= totalPages}
          className="p-2 rounded-lg border border-gray-300 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
          aria-label="Next page"
          title="Next"
        >
          <Icon name="chevron-right" className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => onPageChange(next5)}
          disabled={safePage >= totalPages}
          className="p-2 rounded-lg border border-gray-300 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-0.5"
          aria-label="Next 5 pages"
          title="Next 5 pages"
        >
          <Icon name="chevron-right" className="w-4 h-4" />
          <Icon name="chevron-right" className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

export { ROWS_OPTIONS };
