import React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

function Pagination({ page, pageCount, total, limit = 100, onPageChange }) {
  if (total === 0) return null;

  return (
    <div className="pagination-bar" aria-label="Paginación">
      <span>
        Página {page} de {pageCount} · {total} de los últimos {limit}
      </span>
      <div className="pagination-actions">
        <button
          type="button"
          className="icon-button"
          title="Página anterior"
          aria-label="Página anterior"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          <ChevronLeft size={16} />
        </button>
        <button
          type="button"
          className="icon-button"
          title="Página siguiente"
          aria-label="Página siguiente"
          disabled={page >= pageCount}
          onClick={() => onPageChange(page + 1)}
        >
          <ChevronRight size={16} />
        </button>
      </div>
    </div>
  );
}

export default Pagination;
