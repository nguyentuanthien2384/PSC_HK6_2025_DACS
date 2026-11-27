import React from "react";

function ItemCategory({ active, onSelect, data }) {
    return (
        <li>
            <button
                type="button"
                className="blog-category-filter"
                aria-pressed={active}
                onClick={() => onSelect(data.code)}
            >
                <span>{data.value}</span>
                {data.countPost != null && <span>({data.countPost})</span>}
            </button>
        </li>
    );
}

export default ItemCategory;
