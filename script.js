
/*SPENT - MAIN JAVASCRIPT
   Connects Dashboard, Add Expense,
   Spending, and Savings pages.*/


/*DATA AND LOCAL STORAGE*/

const STORAGE_KEYS = {
    expenses: "SPENTExpenses",
    income: "SPENTMonthlyIncome",
    savings: "SPENTSavingsGoals"
};

function loadData(key, fallback) {
    try {
        const savedData = localStorage.getItem(key);
        return savedData ? JSON.parse(savedData) : fallback;
    } catch (error) {
        console.error("Could not load saved data:", error);
        return fallback;
    }
}

function saveData(key, data) {
    try {
        localStorage.setItem(key, JSON.stringify(data));
    } catch (error) {
        console.error("Could not save data:", error);
        alert("Your data could not be saved. Check your browser storage settings.");
    }
}

let expenses = loadData(STORAGE_KEYS.expenses, []);
let monthlyIncome = Number(loadData(STORAGE_KEYS.income, 0));
let savingsGoals = loadData(STORAGE_KEYS.savings, []);

if (!Array.isArray(expenses)) expenses = [];
if (!Array.isArray(savingsGoals)) savingsGoals = [];
if (!Number.isFinite(monthlyIncome)) monthlyIncome = 0;

expenses = expenses.map((expense, index) => ({
    ...expense,
    id: expense.id || `old-expense-${index}`
}));

/*GENERAL HELPER FUNCTIONS*/

function formatMoney(amount) {
    return Number(amount || 0).toLocaleString("en-US", {
        style: "currency",
        currency: "USD"
    });
}

function getToday() {
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, "0");
    const day = String(today.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}

function formatDate(dateString) {
    if (!dateString) return "No date";

    const date = new Date(`${dateString}T12:00:00`);

    if (Number.isNaN(date.getTime())) return "No date";

    return date.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric"
    });
}

function getCurrentMonthExpenses() {
    const currentMonth = getToday().slice(0, 7);

    return expenses.filter(expense =>
        expense.date && expense.date.startsWith(currentMonth)
    );
}

function getCurrentWeekExpenses() {
    const today = new Date();
    const startOfWeek = new Date(today);

    // Monday is the first day of the week.
    const day = today.getDay();
    const difference = day === 0 ? 6 : day - 1;

    startOfWeek.setDate(today.getDate() - difference);
    startOfWeek.setHours(0, 0, 0, 0);

    return expenses.filter(expense => {
        const expenseDate = new Date(`${expense.date}T12:00:00`);

        return expenseDate >= startOfWeek &&
            expenseDate <= today;
    });
}

function getFilteredExpenses(filter) {
    if (filter === "week") return getCurrentWeekExpenses();
    if (filter === "all") return expenses;

    return getCurrentMonthExpenses();
}

function getExpenseTotal(list) {
    return list.reduce((total, expense) => {
        return total + Number(expense.amount || 0);
    }, 0);
}


/*DASHBOARD*/

function updateDashboard() {
    const incomeElement = document.getElementById("monthly-income");
    const totalSpentElement = document.getElementById("total-spent");
    const remainingBudgetElement = document.getElementById("remaining-budget");

    const monthlyExpenses = getCurrentMonthExpenses();
    const totalSpent = getExpenseTotal(monthlyExpenses);
    const remainingBudget = monthlyIncome - totalSpent;

    if (incomeElement) {
        incomeElement.textContent = formatMoney(monthlyIncome);

        // Click the income amount to change it.
        incomeElement.title = "Click to update your monthly income";
        incomeElement.style.cursor = "pointer";
        incomeElement.onclick = editMonthlyIncome;
    }

    if (totalSpentElement) {
        totalSpentElement.textContent = formatMoney(totalSpent);
    }

    if (remainingBudgetElement) {
        remainingBudgetElement.textContent = formatMoney(remainingBudget);
    }

    updateBudgetProgress();
    renderDashboardExpenses();
    renderDashboardChart();
}

function editMonthlyIncome() {
    const answer = prompt(
        "Enter your monthly income:",
        monthlyIncome || ""
    );

    if (answer === null) return;

    const amount = Number(answer);

    if (!Number.isFinite(amount) || amount < 0) {
        alert("Please enter a valid income amount.");
        return;
    }

    monthlyIncome = Math.round(amount * 100) / 100;

    saveData(STORAGE_KEYS.income, monthlyIncome);
    updateDashboard();
}

function updateBudgetProgress() {
    const budgetItems = document.querySelectorAll(
        ".budget-progress-item"
    );

    budgetItems.forEach(item => {
        const categoryElement = item.querySelector(
            ".progress-label span:first-child"
        );

        const amountLabel = item.querySelector(
            ".progress-label span:last-child"
        );

        const progressFill = item.querySelector(".progress-fill");

        if (!categoryElement || !amountLabel || !progressFill) return;

        const category = categoryElement.textContent.trim();

        // Category budgets can be added later.
        const categoryLimit = 0;

        const categorySpent = getExpenseTotal(
            getCurrentMonthExpenses().filter(
                expense => expense.category === category
            )
        );

        if (categoryLimit <= 0) {
            amountLabel.textContent = categorySpent > 0
                ? `${formatMoney(categorySpent)} spent`
                : "No budget set";

            progressFill.style.width = "0%";
            return;
        }

        const percentage = Math.min(
            (categorySpent / categoryLimit) * 100,
            100
        );

        amountLabel.textContent =
            `${formatMoney(categorySpent)} / ${formatMoney(categoryLimit)}`;

        progressFill.style.width = `${percentage}%`;
    });
}

function renderDashboardExpenses() {
    const list = document.getElementById("expense-list");

    if (!list) return;

    list.innerHTML = "";

    if (expenses.length === 0) {
        list.innerHTML = `
            <tr>
                <td colspan="4" class="empty-table-message">
                    No expenses yet. Add your first expense!
                </td>
            </tr>
        `;
        return;
    }

    const newestExpenses = [...expenses].reverse().slice(0, 5);

    newestExpenses.forEach(expense => {
        const row = document.createElement("tr");

        [expense.name, expense.category, formatDate(expense.date),
            formatMoney(expense.amount)].forEach(value => {
            const cell = document.createElement("td");
            cell.textContent = value;
            row.appendChild(cell);
        });

        list.appendChild(row);
    });
}



/* DASHBOARD SPENDING CHART */
function renderDashboardChart() {
    const chart = document.getElementById("spending-chart");
    const periodSelect = document.getElementById("spending-period");
    if (!chart) return;

    const period = periodSelect ? periodSelect.value : "month";
    const chartExpenses = period === "week"
        ? getCurrentWeekExpenses()
        : getCurrentMonthExpenses();

    const totals = {};
    chartExpenses.forEach(expense => {
        const category = expense.category || "Other";
        totals[category] = (totals[category] || 0) + Number(expense.amount || 0);
    });

    chart.innerHTML = "";

    const entries = Object.entries(totals).sort((a, b) => b[1] - a[1]);
    if (entries.length === 0) {
        const message = document.createElement("p");
        message.textContent = "No spending recorded for this period yet.";
        chart.appendChild(message);
        return;
    }

    const bars = document.createElement("div");
    bars.className = "dashboard-chart-bars";

    entries.forEach(([category, amount]) => {
        const row = document.createElement("div");
        row.className = "dashboard-chart-row";

        const label = document.createElement("div");
        label.className = "dashboard-chart-label";
        label.textContent = category;

        const track = document.createElement("div");
        track.className = "dashboard-chart-track";

        const fill = document.createElement("div");
        fill.className = "dashboard-chart-fill";
        const maximum = entries[0][1] || 1;
        fill.style.width = `${Math.max(2, (amount / maximum) * 100)}%`;
        track.appendChild(fill);

        const value = document.createElement("span");
        value.className = "dashboard-chart-value";
        value.textContent = formatMoney(amount);

        row.append(label, track, value);
        bars.appendChild(row);
    });

    chart.appendChild(bars);
}


/*ADD EXPENSE PAGE*/

function setupExpenseForm() {
    const form = document.getElementById("expense-form");

    if (!form) return;

    const dateInput = document.getElementById("expense-date");

    if (dateInput && !dateInput.value) {
        dateInput.value = getToday();
    }

    form.addEventListener("submit", event => {
        event.preventDefault();

        const name = document.getElementById("expense-name").value.trim();
        const amount = Number(document.getElementById("expense-amount").value);
        const category = document.getElementById("expense-category").value;
        const date = document.getElementById("expense-date").value;
        const notes = document.getElementById("expense-notes")?.value.trim() || "";

        if (!name || !category || !date) {
            alert("Please complete all required fields.");
            return;
        }

        if (!Number.isFinite(amount) || amount <= 0) {
            alert("Please enter an amount greater than $0.");
            return;
        }

        const newExpense = {
            id: Date.now().toString(),
            name: name,
            amount: Math.round(amount * 100) / 100,
            category: category,
            date: date,
            notes: notes
        };

        expenses.push(newExpense);
        saveData(STORAGE_KEYS.expenses, expenses);

        form.reset();

        if (dateInput) {
            dateInput.value = getToday();
        }

        alert("Your expense has been saved!");

        // Return to the dashboard after saving.
        window.location.href = "index.html";
    });
}


/*SPENDING PAGE*/

function renderSpendingPage() {
    const totalElement = document.getElementById("spending-total");
    const countElement = document.getElementById("spending-count");
    const averageElement = document.getElementById("average-expense");
    const list = document.getElementById("spending-list");
    const breakdown = document.getElementById("category-breakdown");
    const filter = document.getElementById("spending-filter");

    if (!totalElement && !list && !breakdown) return;

    const selectedFilter = filter ? filter.value : "month";
    const filteredExpenses = getFilteredExpenses(selectedFilter);

    const total = getExpenseTotal(filteredExpenses);
    const count = filteredExpenses.length;
    const average = count > 0 ? total / count : 0;

    if (totalElement) totalElement.textContent = formatMoney(total);
    if (countElement) countElement.textContent = count;
    if (averageElement) averageElement.textContent = formatMoney(average);

    // Render transaction history.
    if (list) {
        list.innerHTML = "";

        if (filteredExpenses.length === 0) {
            list.innerHTML = `
                <tr>
                    <td colspan="4" class="empty-table-message">
                        No expenses found for this time period.
                    </td>
                </tr>
            `;
        } else {
            [...filteredExpenses].reverse().forEach(expense => {
                const row = document.createElement("tr");

                const values = [
                    expense.name,
                    expense.category,
                    formatDate(expense.date),
                    formatMoney(expense.amount)
                ];

                values.forEach(value => {
                    const cell = document.createElement("td");
                    cell.textContent = value;
                    row.appendChild(cell);
                });

                const actionCell = document.createElement("td");
                const deleteButton = document.createElement("button");

                deleteButton.type = "button";
                deleteButton.textContent = "Delete";
                deleteButton.className = "secondary-button";
                deleteButton.dataset.action = "delete-expense";
                deleteButton.dataset.id = expense.id;

                actionCell.appendChild(deleteButton);
                row.appendChild(actionCell);

                list.appendChild(row);
            });
        }
    }

    // Render category breakdown.
    if (breakdown) {
        breakdown.innerHTML = "";

        if (filteredExpenses.length === 0) {
            breakdown.innerHTML = `
                <div class="empty-state">
                    <h3>No spending data yet</h3>
                    <p>Your category breakdown will appear after you add expenses.</p>
                </div>
            `;
        } else {
            const categoryTotals = {};

            filteredExpenses.forEach(expense => {
                const category = expense.category || "Other";

                categoryTotals[category] =
                    (categoryTotals[category] || 0) + Number(expense.amount);
            });

            Object.entries(categoryTotals)
                .sort((a, b) => b[1] - a[1])
                .forEach(([category, amount]) => {
                    const percentage = total > 0
                        ? (amount / total) * 100
                        : 0;

                    const item = document.createElement("div");
                    item.className = "category-breakdown-item";

                    item.innerHTML = `
                        <div class="category-breakdown-label">
                            <span class="category-name"></span>
                            <span class="category-amount"></span>
                        </div>
                        <div class="category-breakdown-track">
                            <div class="category-breakdown-fill"></div>
                        </div>
                    `;

                    item.querySelector(".category-name").textContent = category;
                    item.querySelector(".category-amount").textContent =
                        `${formatMoney(amount)} (${percentage.toFixed(1)}%)`;

                    item.querySelector(".category-breakdown-fill")
                        .style.width = `${percentage}%`;

                    breakdown.appendChild(item);
                });
        }
    }
}


/*SAVINGS PAGE*/

function setupSavingsForm() {
    const form = document.getElementById("savings-form");

    if (!form) return;

    form.addEventListener("submit", event => {
        event.preventDefault();

        const name = document.getElementById("goal-name").value.trim();
        const target = Number(document.getElementById("goal-amount").value);
        const savedField = document.getElementById("amount-saved");
        const saved = Number(savedField ? savedField.value : 0);
        const date = document.getElementById("goal-date").value;

        if (!name) {
            alert("Please enter a name for your savings goal.");
            return;
        }

        if (!Number.isFinite(target) || target <= 0) {
            alert("Please enter a target amount greater than $0.");
            return;
        }

        if (!Number.isFinite(saved) || saved < 0 || saved > target) {
            alert("Your saved amount must be between $0 and your target amount.");
            return;
        }

        const newGoal = {
            id: Date.now().toString(),
            name: name,
            target: Math.round(target * 100) / 100,
            saved: Math.round(saved * 100) / 100,
            date: date
        };

        savingsGoals.push(newGoal);
        saveData(STORAGE_KEYS.savings, savingsGoals);

        form.reset();
        renderSavingsPage();

        alert("Your savings goal has been created!");
    });
}

function renderSavingsPage() {
    const totalSavedElement = document.getElementById("total-saved");
    const totalGoalElement = document.getElementById("total-savings-goal");
    const completedElement = document.getElementById("completed-goals");
    const list = document.getElementById("savings-goals-list");

    if (!totalSavedElement && !totalGoalElement && !list) return;

    const totalSaved = savingsGoals.reduce(
        (total, goal) => total + Number(goal.saved || 0), 0
    );

    const totalGoal = savingsGoals.reduce(
        (total, goal) => total + Number(goal.target || 0), 0
    );

    const completed = savingsGoals.filter(
        goal => Number(goal.saved) >= Number(goal.target)
    ).length;

    if (totalSavedElement) {
        totalSavedElement.textContent = formatMoney(totalSaved);
    }

    if (totalGoalElement) {
        totalGoalElement.textContent = formatMoney(totalGoal);
    }

    if (completedElement) {
        completedElement.textContent = completed;
    }

    if (!list) return;

    list.innerHTML = "";

    if (savingsGoals.length === 0) {
        list.innerHTML = `
            <div class="empty-state">
                <h3>No savings goals yet</h3>
                <p>Create your first savings goal to start tracking your progress.</p>
            </div>
        `;
        return;
    }

    savingsGoals.forEach(goal => {
        const target = Number(goal.target);
        const saved = Number(goal.saved);
        const percentage = target > 0
            ? Math.min((saved / target) * 100, 100)
            : 0;

        const remaining = Math.max(target - saved, 0);

        const item = document.createElement("article");
        item.className = "savings-goal-item";

        item.innerHTML = `
            <div class="savings-goal-header">
                <div>
                    <h4 class="goal-title"></h4>
                    <p class="goal-date"></p>
                </div>
                <strong class="goal-percentage"></strong>
            </div>

            <div class="savings-goal-progress">
                <div class="savings-goal-progress-fill"></div>
            </div>

            <div class="savings-goal-footer">
                <span class="goal-saved"></span>
                <span class="goal-remaining"></span>
            </div>

            <div class="goal-actions">
                <button type="button" class="primary-button"
                    data-action="add-savings" data-id="${goal.id}">
                    Add Savings
                </button>

                <button type="button" class="secondary-button"
                    data-action="delete-goal" data-id="${goal.id}">
                    Delete Goal
                </button>
            </div>
        `;

        item.querySelector(".goal-title").textContent = goal.name;
        item.querySelector(".goal-date").textContent =
            goal.date ? `Target date: ${formatDate(goal.date)}` : "No target date";

        item.querySelector(".goal-percentage").textContent =
            `${percentage.toFixed(0)}%`;

        item.querySelector(".savings-goal-progress-fill")
            .style.width = `${percentage}%`;

        item.querySelector(".goal-saved").textContent =
            `${formatMoney(saved)} saved of ${formatMoney(target)}`;

        item.querySelector(".goal-remaining").textContent =
            remaining > 0 ? `${formatMoney(remaining)} to go` : "Goal completed!";

        list.appendChild(item);
    });
}


/*BUTTON ACTIONS*/

document.addEventListener("click", event => {
    const button = event.target.closest("button[data-action]");

    if (!button) return;

    const action = button.dataset.action;
    const id = button.dataset.id;

    if (action === "delete-expense") {
        const confirmed = confirm("Are you sure you want to delete this expense?");
        if (!confirmed) return;

        expenses = expenses.filter(expense => expense.id !== id);

        saveData(STORAGE_KEYS.expenses, expenses);
        updateDashboard();
        renderSpendingPage();
    }

    if (action === "add-savings") {
        const goal = savingsGoals.find(item => item.id === id);
        if (!goal) return;

        const answer = prompt(
            `How much would you like to add to "${goal.name}"?`
        );

        if (answer === null) return;

        const amount = Number(answer);

        if (!Number.isFinite(amount) || amount <= 0) {
            alert("Please enter an amount greater than $0.");
            return;
        }

        goal.saved = Math.round(
            (Number(goal.saved || 0) + amount) * 100
        ) / 100;

        saveData(STORAGE_KEYS.savings, savingsGoals);
        renderSavingsPage();
    }

    if (action === "delete-goal") {
        const confirmed = confirm("Are you sure you want to delete this savings goal?");
        if (!confirmed) return;

        savingsGoals = savingsGoals.filter(goal => goal.id !== id);

        saveData(STORAGE_KEYS.savings, savingsGoals);
        renderSavingsPage();
    }
});


/*PAGE INITIALIZATION*/

document.addEventListener("DOMContentLoaded", () => {
    setupExpenseForm();
    setupSavingsForm();

    updateDashboard();
    renderSpendingPage();
    renderSavingsPage();

    const dashboardPeriod = document.getElementById("spending-period");
    if (dashboardPeriod) {
        dashboardPeriod.addEventListener("change", renderDashboardChart);
    }

    const spendingFilter = document.getElementById("spending-filter");

    if (spendingFilter) {
        spendingFilter.addEventListener("change", renderSpendingPage);
    }
});