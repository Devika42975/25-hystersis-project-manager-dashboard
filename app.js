const columns = [
  { id: "backlog", title: "Backlog" },
  { id: "in-progress", title: "In Progress" },
  { id: "review", title: "Review" },
  { id: "done", title: "Done" }
];

const seedTasks = [
  {
    id: 1,
    title: "Finalize launch narrative",
    assignee: "Ava",
    priority: "High",
    start: "2026-02-18",
    due: "2026-02-22",
    status: "review",
    tags: ["copy", "brand"]
  },
  {
    id: 2,
    title: "Homepage hero refresh",
    assignee: "Leo",
    priority: "Medium",
    start: "2026-02-20",
    due: "2026-02-25",
    status: "in-progress",
    tags: ["design", "ui"]
  },
  {
    id: 3,
    title: "Pricing page QA",
    assignee: "Nia",
    priority: "Low",
    start: "2026-02-24",
    due: "2026-02-26",
    status: "backlog",
    tags: ["qa", "web"]
  },
  {
    id: 4,
    title: "Press kit asset export",
    assignee: "Mika",
    priority: "Medium",
    start: "2026-02-18",
    due: "2026-02-20",
    status: "done",
    tags: ["marketing"]
  }
];

const state = {
  tasks: loadTasks(),
  filters: {
    status: "",
    assignee: "",
    priority: "",
    search: ""
  },
  activeTaskId: null,
  calendarMode: "month",
  calendarFocusDate: new Date()
};

const kanbanBoard = document.getElementById("kanbanBoard");
const taskTableBody = document.getElementById("taskTableBody");
const statusFilter = document.getElementById("statusFilter");
const assigneeFilter = document.getElementById("assigneeFilter");
const priorityFilter = document.getElementById("priorityFilter");
const globalSearch = document.getElementById("globalSearch");
const detailPanel = document.getElementById("detailPanel");
const detailContent = document.getElementById("detailContent");
const progressValue = document.getElementById("progressValue");
const progressBar = document.getElementById("progressBar");
const openTasks = document.getElementById("openTasks");
const overdueTasks = document.getElementById("overdueTasks");
const teamLoad = document.getElementById("teamLoad");
const calendarTitle = document.getElementById("calendarTitle");
const calendarGrid = document.getElementById("calendarGrid");
const calendarPrev = document.getElementById("calendarPrev");
const calendarNext = document.getElementById("calendarNext");
const calendarMonth = document.getElementById("calendarMonth");
const calendarWeek = document.getElementById("calendarWeek");
const calendarPicker = document.getElementById("calendarPicker");
const timelineList = document.getElementById("timelineList");

function loadTasks() {
  const saved = localStorage.getItem("pm_tasks");
  if (!saved) return seedTasks;
  try {
    const parsed = JSON.parse(saved);
    return parsed.map((task) => normalizeTask(task));
  } catch (error) {
    return seedTasks;
  }
}

function normalizeTask(task) {
  if (task.start) return task;
  const dueDate = new Date(task.due);
  const startDate = new Date(dueDate);
  startDate.setDate(startDate.getDate() - 3);
  return { ...task, start: dateKey(startDate) };
}

function saveTasks() {
  localStorage.setItem("pm_tasks", JSON.stringify(state.tasks));
}

function normalize(value) {
  return value.trim().toLowerCase();
}

function dateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function parseDate(value) {
  return new Date(`${value}T00:00:00`);
}

function addDays(date, amount) {
  const next = new Date(date);
  next.setDate(next.getDate() + amount);
  return next;
}

function startOfWeek(date) {
  const start = new Date(date);
  start.setDate(start.getDate() - start.getDay());
  return start;
}

function applyFilters(tasks) {
  const { status, assignee, priority, search } = state.filters;
  return tasks.filter((task) => {
    const statusMatch = status ? task.status === status : true;
    const assigneeMatch = assignee ? task.assignee === assignee : true;
    const priorityMatch = priority ? task.priority === priority : true;
    const searchMatch = search
      ? normalize(task.title).includes(search) ||
        task.tags.some((tag) => normalize(tag).includes(search))
      : true;
    return statusMatch && assigneeMatch && priorityMatch && searchMatch;
  });
}

function renderBoard() {
  kanbanBoard.innerHTML = "";
  const filtered = applyFilters(state.tasks);

  columns.forEach((column) => {
    const col = document.createElement("div");
    col.className = "column";
    col.dataset.status = column.id;
    col.innerHTML = `<h4>${column.title}</h4>`;

    filtered
      .filter((task) => task.status === column.id)
      .forEach((task) => {
        col.appendChild(createTaskCard(task));
      });

    col.addEventListener("dragover", (event) => event.preventDefault());
    col.addEventListener("drop", handleDrop);

    kanbanBoard.appendChild(col);
  });
}

function createTaskCard(task) {
  const card = document.createElement("div");
  card.className = "task-card";
  card.draggable = true;
  card.dataset.id = task.id;

  const tags = task.tags
    .map((tag) => `<span class="tag">${tag}</span>`)
    .join("");

  card.innerHTML = `
    <strong>${task.title}</strong>
    <small>${task.assignee} • Due ${task.due}</small>
    <div class="task-tags">${tags}</div>
    <div class="task-actions">
      <span>${task.priority}</span>
      <button type="button" data-action="detail">Details</button>
    </div>
  `;

  card.addEventListener("dragstart", handleDragStart);
  card.addEventListener("click", () => showDetails(task.id));

  return card;
}

function renderTable() {
  taskTableBody.innerHTML = "";
  const filtered = applyFilters(state.tasks);

  filtered.forEach((task) => {
    const row = document.createElement("tr");
    row.innerHTML = `
      <td>${task.title}</td>
      <td>${task.assignee}</td>
      <td>${task.priority}</td>
      <td>${task.due}</td>
      <td>${columnTitle(task.status)}</td>
    `;
    row.addEventListener("click", () => showDetails(task.id));
    taskTableBody.appendChild(row);
  });
}

function renderCalendar() {
  if (!calendarGrid) return;

  const focusDate = state.calendarFocusDate;
  const viewDate = state.calendarMode === "month"
    ? new Date(focusDate.getFullYear(), focusDate.getMonth(), 1)
    : startOfWeek(focusDate);
  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();
  const firstDayIndex = viewDate.getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const daysInPrevMonth = new Date(year, month, 0).getDate();
  const filtered = applyFilters(state.tasks);

  calendarTitle.textContent = state.calendarMode === "month"
    ? viewDate.toLocaleString("en-US", { month: "long", year: "numeric" })
    : `${viewDate.toLocaleDateString("en-US", { month: "short", day: "numeric" })} - ${addDays(viewDate, 6).toLocaleDateString("en-US", { month: "short", day: "numeric" })}`;
  calendarGrid.innerHTML = "";

  ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].forEach((label) => {
    const weekday = document.createElement("div");
    weekday.className = "calendar-weekday";
    weekday.textContent = label;
    calendarGrid.appendChild(weekday);
  });

  const totalCells = state.calendarMode === "month" ? 42 : 7;
  for (let i = 0; i < totalCells; i += 1) {
    const dayNumber = state.calendarMode === "month"
      ? i - firstDayIndex + 1
      : i + 1;
    let cellDate;
    let muted = false;

    if (state.calendarMode === "month" && dayNumber <= 0) {
      const prevDay = daysInPrevMonth + dayNumber;
      cellDate = new Date(year, month - 1, prevDay);
      muted = true;
    } else if (state.calendarMode === "month" && dayNumber > daysInMonth) {
      const nextDay = dayNumber - daysInMonth;
      cellDate = new Date(year, month + 1, nextDay);
      muted = true;
    } else if (state.calendarMode === "month") {
      cellDate = new Date(year, month, dayNumber);
    } else {
      cellDate = addDays(viewDate, i);
    }

    const cellKey = dateKey(cellDate);
    const cell = document.createElement("div");
    cell.className = `calendar-day${muted ? " muted" : ""}`;
    cell.dataset.date = cellKey;
    cell.addEventListener("dragover", handleCalendarDragOver);
    cell.addEventListener("dragleave", handleCalendarDragLeave);
    cell.addEventListener("drop", handleCalendarDrop);

    const dateLabel = document.createElement("div");
    dateLabel.className = "date";
    dateLabel.textContent = cellDate.getDate();

    const events = document.createElement("div");
    events.className = "calendar-events";
    const tasksForDay = filtered.filter((task) => task.due === cellKey);

    tasksForDay.slice(0, 3).forEach((task) => {
      const event = document.createElement("div");
      event.className = "event-pill";
      event.textContent = task.title;
      event.draggable = true;
      event.dataset.id = task.id;
      event.addEventListener("dragstart", handleCalendarDragStart);
      event.addEventListener("click", () => showDetails(task.id));
      events.appendChild(event);
    });

    if (tasksForDay.length > 3) {
      const more = document.createElement("div");
      more.className = "event-pill";
      more.textContent = `+${tasksForDay.length - 3} more`;
      events.appendChild(more);
    }

    cell.appendChild(dateLabel);
    cell.appendChild(events);
    calendarGrid.appendChild(cell);
  }
}

function priorityWidth(priority) {
  if (priority === "High") return 90;
  if (priority === "Medium") return 65;
  return 40;
}

function calculateKPIs() {
  const all = state.tasks;
  const done = all.filter((task) => task.status === "done");
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  
  const onTimeCount = done.filter((task) => new Date(task.due) >= today).length;
  const completionRate = all.length ? Math.round((done.length / all.length) * 100) : 0;
  const onTimeRate = done.length ? Math.round((onTimeCount / done.length) * 100) : 0;
  const overdueTasks = all.filter((task) => new Date(task.due) < today && task.status !== "done").length;
  
  const startDates = done.map((task) => new Date(task.start || task.due));
  const dueDates = done.map((task) => new Date(task.due));
  const avgCompletionTime = done.length 
    ? Math.round(done.reduce((sum, task) => {
        const start = new Date(task.start || task.due);
        const due = new Date(task.due);
        return sum + (due - start) / (1000 * 60 * 60 * 24);
      }, 0) / done.length)
    : 0;

  return {
    completionRate,
    onTimeRate,
    overdueTasks,
    avgCompletionTime
  };
}

function getStatusDistribution() {
  const filtered = applyFilters(state.tasks);
  const distribution = {};
  
  columns.forEach((col) => {
    distribution[col.id] = {
      title: col.title,
      count: filtered.filter((task) => task.status === col.id).length
    };
  });
  
  return distribution;
}

function getPriorityDistribution() {
  const filtered = applyFilters(state.tasks);
  const distribution = {
    High: filtered.filter((task) => task.priority === "High").length,
    Medium: filtered.filter((task) => task.priority === "Medium").length,
    Low: filtered.filter((task) => task.priority === "Low").length
  };
  
  return distribution;
}

function getWorkloadByMember() {
  const filtered = applyFilters(state.tasks);
  const workload = {};
  
  filtered.forEach((task) => {
    if (!workload[task.assignee]) {
      workload[task.assignee] = { total: 0, done: 0 };
    }
    workload[task.assignee].total++;
    if (task.status === "done") workload[task.assignee].done++;
  });
  
  return Object.entries(workload)
    .map(([name, data]) => ({
      name,
      total: data.total,
      done: data.done,
      percentage: data.total ? Math.round((data.done / data.total) * 100) : 0
    }))
    .sort((a, b) => b.total - a.total);
}

function getTeamPerformance() {
  const filtered = applyFilters(state.tasks);
  const performance = {};
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  
  filtered.filter((task) => task.status === "done").forEach((task) => {
    if (!performance[task.assignee]) {
      performance[task.assignee] = { completed: 0, onTime: 0 };
    }
    performance[task.assignee].completed++;
    if (new Date(task.due) >= today) {
      performance[task.assignee].onTime++;
    }
  });
  
  return Object.entries(performance)
    .map(([name, data]) => ({
      name,
      completed: data.completed,
      onTimeRate: data.completed ? Math.round((data.onTime / data.completed) * 100) : 0
    }))
    .sort((a, b) => b.completed - a.completed)
    .slice(0, 5);
}

function getTimelineHealth() {
  const all = state.tasks;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  
  const done = all.filter((task) => task.status === "done");
  const doneOnTime = done.filter((task) => new Date(task.due) >= today).length;
  const doneOverdue = done.filter((task) => new Date(task.due) < today).length;
  
  const pending = all.filter((task) => task.status !== "done");
  const pendingOnTime = pending.filter((task) => new Date(task.due) >= today).length;
  const pendingOverdue = pending.filter((task) => new Date(task.due) < today).length;

  return {
    completed: { onTime: doneOnTime, overdue: doneOverdue },
    pending: { onTime: pendingOnTime, overdue: pendingOverdue }
  };
}

function renderReports() {
  const kpi = calculateKPIs();
  const statusDist = getStatusDistribution();
  const priorityDist = getPriorityDistribution();
  const workload = getWorkloadByMember();
  const performance = getTeamPerformance();
  const health = getTimelineHealth();

  // Update KPI cards
  document.getElementById("kpiCompletion").textContent = `${kpi.completionRate}%`;
  document.getElementById("kpiOnTime").textContent = `${kpi.onTimeRate}%`;
  document.getElementById("kpiAvgTime").textContent = `${kpi.avgCompletionTime}d`;
  document.getElementById("kpiOverdue").textContent = `${kpi.overdueTasks}`;

  // Status Distribution Chart
  const statusChart = document.getElementById("statusChart");
  statusChart.innerHTML = "";
  const totalTasks = Object.values(statusDist).reduce((sum, item) => sum + item.count, 0);
  
  Object.values(statusDist).forEach((item) => {
    const percentage = totalTasks ? Math.round((item.count / totalTasks) * 100) : 0;
    const bar = document.createElement("div");
    bar.className = "chart-bar";
    bar.innerHTML = `
      <div class="chart-bar-label">
        <span>${item.title}</span>
        <span>${item.count}</span>
      </div>
      <div class="chart-bar-track">
        <div class="chart-bar-fill" style="width: ${percentage}%">${percentage}%</div>
      </div>
    `;
    statusChart.appendChild(bar);
  });

  // Priority Distribution Chart
  const priorityChart = document.getElementById("priorityChart");
  priorityChart.innerHTML = "";
  const totalPriority = Object.values(priorityDist).reduce((sum, count) => sum + count, 0);
  
  Object.entries(priorityDist).forEach(([priority, count]) => {
    const percentage = totalPriority ? Math.round((count / totalPriority) * 100) : 0;
    const bar = document.createElement("div");
    bar.className = "chart-bar";
    bar.innerHTML = `
      <div class="chart-bar-label">
        <span>${priority} Priority</span>
        <span>${count}</span>
      </div>
      <div class="chart-bar-track">
        <div class="chart-bar-fill" style="width: ${percentage}%">${percentage}%</div>
      </div>
    `;
    priorityChart.appendChild(bar);
  });

  // Workload Chart
  const workloadChart = document.getElementById("workloadChart");
  workloadChart.innerHTML = "";
  const maxWorkload = Math.max(...workload.map((m) => m.total), 1);
  
  workload.forEach((member) => {
    const percentage = (member.total / maxWorkload) * 100;
    const item = document.createElement("div");
    item.className = "member-item";
    item.innerHTML = `
      <div class="member-name">
        <span>${member.name}</span>
        <span>${member.done}/${member.total} done</span>
      </div>
      <div class="member-bar">
        <div class="member-bar-fill" style="width: ${percentage}%"></div>
      </div>
    `;
    workloadChart.appendChild(item);
  });

  if (workload.length === 0) {
    workloadChart.innerHTML = "<p style='color: var(--muted); text-align: center;'>No tasks assigned</p>";
  }

  // Team Performance Chart
  const performanceChart = document.getElementById("performanceChart");
  performanceChart.innerHTML = "";
  
  performance.forEach((member) => {
    const item = document.createElement("div");
    item.className = "perf-item";
    item.innerHTML = `
      <div class="perf-name">
        ${member.name}
        <span class="perf-badge">${member.onTimeRate}% on-time</span>
      </div>
      <div class="perf-stats">
        <span>✓ ${member.completed} completed</span>
      </div>
    `;
    performanceChart.appendChild(item);
  });

  if (performance.length === 0) {
    performanceChart.innerHTML = "<p style='color: var(--muted); text-align: center;'>No completed tasks yet</p>";
  }

  // Timeline Health Chart
  const timelineHealthChart = document.getElementById("timelineHealthChart");
  timelineHealthChart.innerHTML = "";

  // Completed tasks
  const completedTotal = health.completed.onTime + health.completed.overdue;
  const completedRows = document.createElement("div");
  completedRows.innerHTML = `
    <div class="health-row">
      <div class="health-label">Completed</div>
      <div class="health-bar">
        ${health.completed.onTime > 0 ? `<div class="health-bar-segment health-on-time" style="width: ${(health.completed.onTime / Math.max(completedTotal, 1)) * 100}%">${health.completed.onTime}</div>` : ""}
        ${health.completed.overdue > 0 ? `<div class="health-bar-segment health-overdue" style="width: ${(health.completed.overdue / Math.max(completedTotal, 1)) * 100}%">${health.completed.overdue}</div>` : ""}
      </div>
      <div style="min-width: 80px; text-align: right; font-size: 0.85rem; color: var(--muted);">
        <span class="perf-badge health-on-time" style="background: #10b981; color: white;">on-time</span>
      </div>
    </div>
  `;
  timelineHealthChart.appendChild(completedRows);

  // Pending tasks
  const pendingTotal = health.pending.onTime + health.pending.overdue;
  const pendingRows = document.createElement("div");
  pendingRows.innerHTML = `
    <div class="health-row">
      <div class="health-label">Pending</div>
      <div class="health-bar">
        ${health.pending.onTime > 0 ? `<div class="health-bar-segment health-pending" style="width: ${(health.pending.onTime / Math.max(pendingTotal, 1)) * 100}%">${health.pending.onTime}</div>` : ""}
        ${health.pending.overdue > 0 ? `<div class="health-bar-segment health-overdue" style="width: ${(health.pending.overdue / Math.max(pendingTotal, 1)) * 100}%">${health.pending.overdue}</div>` : ""}
      </div>
      <div style="min-width: 80px; text-align: right; font-size: 0.85rem; color: var(--muted);">
        <span class="perf-badge health-pending" style="background: #f59e0b; color: white;">at-risk</span>
      </div>
    </div>
  `;
  timelineHealthChart.appendChild(pendingRows);
}

function renderTimeline() {
  if (!timelineList) return;

  const filtered = applyFilters(state.tasks)
    .slice()
    .sort((a, b) => new Date(a.due) - new Date(b.due));

  timelineList.innerHTML = "";

  if (!filtered.length) {
    const empty = document.createElement("div");
    empty.className = "placeholder";
    empty.textContent = "No tasks in this schedule.";
    timelineList.appendChild(empty);
    return;
  }

  filtered.forEach((task) => {
    const item = document.createElement("div");
    item.className = "timeline-item";

    const date = document.createElement("div");
    date.className = "timeline-date";
    date.textContent = task.due;

    const card = document.createElement("div");
    card.className = "timeline-card";
    card.innerHTML = `
      <strong>${task.title}</strong>
      <div class="timeline-meta">${task.assignee} • ${columnTitle(task.status)} • ${task.priority}</div>
    `;

    const bar = document.createElement("div");
    bar.className = "timeline-bar";
    bar.style.width = `${priorityWidth(task.priority)}%`;
    card.appendChild(bar);

    item.appendChild(date);
    item.appendChild(card);
    item.addEventListener("click", () => showDetails(task.id));

    timelineList.appendChild(item);
  });
}

function columnTitle(id) {
  const column = columns.find((item) => item.id === id);
  return column ? column.title : "";
}

function showDetails(taskId) {
  const task = state.tasks.find((item) => item.id === taskId);
  if (!task) return;

  state.activeTaskId = taskId;
  detailContent.innerHTML = `
    <h4>${task.title}</h4>
    <p><strong>Assignee:</strong> ${task.assignee}</p>
    <p><strong>Priority:</strong> ${task.priority}</p>
    <p><strong>Start:</strong> ${task.start}</p>
    <p><strong>Due:</strong> ${task.due}</p>
    <p><strong>Status:</strong> ${columnTitle(task.status)}</p>
    <div class="task-tags">${task.tags.map((tag) => `<span class="tag">${tag}</span>`).join("")}</div>
  `;
}

function updateSummary() {
  const total = state.tasks.length;
  const done = state.tasks.filter((task) => task.status === "done").length;
  const overdue = state.tasks.filter((task) => new Date(task.due) < new Date()).length;
  const progress = total ? Math.round((done / total) * 100) : 0;
  const capacity = Math.min(95, 40 + total * 5);

  progressValue.textContent = `${progress}%`;
  progressBar.style.width = `${progress}%`;
  openTasks.textContent = total - done;
  overdueTasks.textContent = overdue;
  teamLoad.textContent = `${capacity}%`;
}

function refreshAssignees() {
  const unique = Array.from(new Set(state.tasks.map((task) => task.assignee)));
  assigneeFilter.innerHTML = "<option value=\"\">Anyone</option>";
  unique.forEach((name) => {
    const option = document.createElement("option");
    option.value = name;
    option.textContent = name;
    assigneeFilter.appendChild(option);
  });
}

function updateView() {
  updateSummary();
  renderBoard();
  renderTable();
  renderCalendar();
  renderTimeline();
  renderReports();
  saveTasks();
}

function handleDragStart(event) {
  event.dataTransfer.setData("text/plain", event.currentTarget.dataset.id);
}

function handleDrop(event) {
  const taskId = Number(event.dataTransfer.getData("text/plain"));
  const targetStatus = event.currentTarget.dataset.status;
  const task = state.tasks.find((item) => item.id === taskId);
  if (!task || task.status === targetStatus) return;

  task.status = targetStatus;
  updateView();
  showDetails(taskId);
}

function handleFilters() {
  state.filters.status = statusFilter.value;
  state.filters.assignee = assigneeFilter.value;
  state.filters.priority = priorityFilter.value;
  state.filters.search = normalize(globalSearch.value || "");
  updateView();
}

function setActiveTab(view) {
  document.querySelectorAll(".tab").forEach((tab) => {
    tab.classList.toggle("active", tab.dataset.view === view);
  });
  document.querySelectorAll(".view").forEach((panel) => {
    panel.classList.toggle("active", panel.dataset.view === view);
  });
}

const modal = document.getElementById("taskModal");
const taskForm = document.getElementById("taskForm");
const taskTitle = document.getElementById("taskTitle");
const taskAssignee = document.getElementById("taskAssignee");
const taskPriority = document.getElementById("taskPriority");
const taskDue = document.getElementById("taskDue");
const taskStatus = document.getElementById("taskStatus");
const taskTags = document.getElementById("taskTags");

function openModal() {
  modal.classList.remove("hidden");
}

function closeModal() {
  modal.classList.add("hidden");
  taskForm.reset();
}

function addTask(event) {
  event.preventDefault();
  const tags = taskTags.value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

  const task = {
    id: Date.now(),
    title: taskTitle.value.trim(),
    assignee: taskAssignee.value.trim(),
    priority: taskPriority.value,
    due: taskDue.value,
    status: taskStatus.value,
    tags
  };

  state.tasks.unshift(task);
  refreshAssignees();
  updateView();
  showDetails(task.id);
  closeModal();
}

function initTabs() {
  document.querySelectorAll(".tab").forEach((tab) => {
    tab.addEventListener("click", () => setActiveTab(tab.dataset.view));
  });
}

function handleCalendarDragStart(event) {
  event.stopPropagation();
  event.dataTransfer.setData("text/plain", event.currentTarget.dataset.id);
}

function handleCalendarDragOver(event) {
  event.preventDefault();
  event.currentTarget.classList.add("drop-target");
}

function handleCalendarDragLeave(event) {
  event.currentTarget.classList.remove("drop-target");
}

function handleCalendarDrop(event) {
  event.preventDefault();
  event.currentTarget.classList.remove("drop-target");
  const taskId = Number(event.dataTransfer.getData("text/plain"));
  const newDueDate = event.currentTarget.dataset.date;
  const task = state.tasks.find((item) => item.id === taskId);
  
  if (!task || task.due === newDueDate) return;
  task.due = newDueDate;
  updateView();
  showDetails(taskId);
}

function initCalendarControls() {
  if (calendarPrev) {
    calendarPrev.addEventListener("click", () => {
      state.calendarFocusDate = addDays(state.calendarFocusDate, -7);
      renderCalendar();
    });
  }
  
  if (calendarNext) {
    calendarNext.addEventListener("click", () => {
      state.calendarFocusDate = addDays(state.calendarFocusDate, 7);
      renderCalendar();
    });
  }
  
  if (calendarMonth) {
    calendarMonth.addEventListener("click", () => {
      state.calendarMode = "month";
      calendarMonth.classList.add("active");
      calendarWeek.classList.remove("active");
      renderCalendar();
    });
  }
  
  if (calendarWeek) {
    calendarWeek.addEventListener("click", () => {
      state.calendarMode = "week";
      calendarWeek.classList.add("active");
      calendarMonth.classList.remove("active");
      renderCalendar();
    });
  }
  
  if (calendarPicker) {
    calendarPicker.addEventListener("change", (event) => {
      state.calendarFocusDate = parseDate(event.target.value);
      renderCalendar();
    });
  }
}

function initSidebarToggle() {
  const toggle = document.getElementById("sidebarToggle");
  const sidebar = document.getElementById("sidebar");
  toggle.addEventListener("click", () => sidebar.classList.toggle("show"));
}

function initDetailPanel() {
  document.getElementById("closeDetail").addEventListener("click", () => {
    detailContent.innerHTML = "<p>Select a task to see details.</p>";
  });
}

function initModal() {
  document.getElementById("newTaskBtn").addEventListener("click", openModal);
  document.getElementById("closeModal").addEventListener("click", closeModal);
  modal.addEventListener("click", (event) => {
    if (event.target === modal) closeModal();
  });
  taskForm.addEventListener("submit", addTask);
}

function initFilters() {
  statusFilter.addEventListener("change", handleFilters);
  assigneeFilter.addEventListener("change", handleFilters);
  priorityFilter.addEventListener("change", handleFilters);
  globalSearch.addEventListener("input", handleFilters);
}

function init() {
  refreshAssignees();
  initTabs();
  initCalendarControls();
  initSidebarToggle();
  initDetailPanel();
  initModal();
  initFilters();
  updateView();
}

init();
