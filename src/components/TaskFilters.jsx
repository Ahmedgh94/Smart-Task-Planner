import { CATEGORY_OPTIONS, PRIORITY_OPTIONS } from "../lib/taskModel";

function TaskFilters({ categories, filters, onChange }) {
  const categoryOptions = Array.from(new Set([...CATEGORY_OPTIONS, ...categories])).sort();

  function updateFilter(fieldName, value) {
    onChange({
      ...filters,
      [fieldName]: value,
    });
  }

  function resetFilters() {
    onChange({
      search: "",
      status: "all",
      priority: "all",
      category: "all",
    });
  }

  return (
    <section className="filters-bar" aria-label="Task filters">
      <label className="search-control">
        <span>Search</span>
        <input
          onChange={(event) => updateFilter("search", event.target.value)}
          placeholder="Search title, notes, category"
          type="search"
          value={filters.search}
        />
      </label>

      <label>
        <span>Status</span>
        <select
          onChange={(event) => updateFilter("status", event.target.value)}
          value={filters.status}
        >
          <option value="all">All</option>
          <option value="current">Active</option>
          <option value="completed">Completed</option>
        </select>
      </label>

      <label>
        <span>Priority</span>
        <select
          onChange={(event) => updateFilter("priority", event.target.value)}
          value={filters.priority}
        >
          <option value="all">All</option>
          {PRIORITY_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </label>

      <label>
        <span>Category</span>
        <select
          onChange={(event) => updateFilter("category", event.target.value)}
          value={filters.category}
        >
          <option value="all">All</option>
          {categoryOptions.map((category) => (
            <option key={category} value={category}>
              {category}
            </option>
          ))}
        </select>
      </label>

      <button className="ghost-btn" onClick={resetFilters} type="button">
        Reset
      </button>
    </section>
  );
}

export default TaskFilters;
