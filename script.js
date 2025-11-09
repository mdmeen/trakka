// Global State Variables
let transactions = [];
let chartColors = {};
let miniBarChart, miniPieChart, mainBarChart;

// --- Local Storage Key Updated for TRAKA ---
const LOCAL_STORAGE_KEY = 'trakaTransactions'; 

// DOM Element Selectors
const balanceEl = document.getElementById('balance-amount');
const incomeEl = document.getElementById('income-amount');
const expenseEl = document.getElementById('expense-amount');
const transactionListEl = document.getElementById('transaction-list');
const transactionForm = document.getElementById('transaction-form');
const clearAllBtn = document.getElementById('clear-all-btn');
const themeToggleBtn = document.getElementById('theme-toggle');
const themeIcon = themeToggleBtn.querySelector('.theme-icon');
const typeInput = document.getElementById('type');
const incomeToggle = document.getElementById('income-toggle');
const expenseToggle = document.getElementById('expense-toggle');
const categorySelect = document.getElementById('category');
const categoryFilter = document.getElementById('category-filter');
const timeframeFilter = document.getElementById('timeframe-filter');
const dateRangeGroup = document.getElementById('date-range-group');
const startDateInput = document.getElementById('start-date');
const endDateInput = document.getElementById('end-date');

// NEW Data Management Selectors
const exportBtn = document.getElementById('export-btn');
const importTriggerBtn = document.getElementById('import-trigger-btn');
const importFileInput = document.getElementById('import-file-input');


// Predefined Categories
const CATEGORIES = {
    income: ['Salary', 'Investment', 'Gift', 'Other Income'],
    expense: ['Food & Drink', 'Housing', 'Transportation', 'Entertainment', 'Utilities', 'Other Expense']
};

/**
 * --- Theme Management ---
 */
function initializeChartColors() {
    const isDark = document.body.classList.contains('dark-mode');
    const textColor = isDark ? '#e0e0e0' : '#333333';
    const gridColor = isDark ? 'rgba(224, 224, 224, 0.1)' : 'rgba(0, 0, 0, 0.1)';
    const incomeColor = isDark ? '#64B5F6' : '#2196F3';
    const expenseColor = isDark ? '#FFAB91' : '#FF7043';

    chartColors = {
        textColor: textColor,
        gridColor: gridColor,
        income: incomeColor,
        expense: expenseColor,
        primary: isDark ? '#4db6ac' : '#4CAF50'
    };

    // Re-render charts to apply new theme colors
    if (miniBarChart) miniBarChart.destroy();
    if (miniPieChart) miniPieChart.destroy();
    if (mainBarChart) mainBarChart.destroy();
    initCharts();
    updateUI(); // Calls updateCharts internally
}

function toggleTheme() {
    const isDark = document.body.classList.toggle('dark-mode');
    localStorage.setItem('theme', isDark ? 'dark' : 'light');
    themeIcon.textContent = isDark ? '🌞' : '🌙';
    initializeChartColors();
}

function loadTheme() {
    const savedTheme = localStorage.getItem('theme') || 'light';
    if (savedTheme === 'dark') {
        document.body.classList.add('dark-mode');
        themeIcon.textContent = '🌞';
    } else {
        document.body.classList.remove('dark-mode');
        themeIcon.textContent = '🌙';
    }
    initializeChartColors();
}

/**
 * --- Local Storage Persistence ---
 */
function getTransactions() {
    const storedTransactions = localStorage.getItem(LOCAL_STORAGE_KEY);
    return storedTransactions ? JSON.parse(storedTransactions) : [];
}

function saveTransactions() {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(transactions));
}

/**
 * --- NEW: Data Backup and Restore Functions ---
 */
function exportData() {
    // 1. Get data and convert to JSON string
    const data = JSON.stringify(transactions, null, 2); // '2' for pretty-print
    const filename = `TRAKA_backup_${new Date().toISOString().slice(0, 10)}.json`;
    
    // 2. Create a Blob object from the JSON string
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);

    // 3. Create a temporary download link and simulate a click
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    
    // 4. Clean up
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    alert('TRAKA data successfully exported!');
}

function importData(event) {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();

    reader.onload = (e) => {
        try {
            // 1. Parse the JSON content
            const importedData = JSON.parse(e.target.result);

            // Basic validation: Check if it's an array and contains necessary fields
            if (!Array.isArray(importedData) || importedData.some(t => !t.id || !t.amount)) {
                throw new Error('Invalid file format. Expected a list of transactions.');
            }

            if (!confirm(`Are you sure you want to REPLACE all ${transactions.length} existing transactions with ${importedData.length} transactions from the file?`)) {
                importFileInput.value = '';
                return;
            }

            // 2. Replace current transactions and update Local Storage
            transactions = importedData; 
            saveTransactions(); 

            // 3. Refresh UI
            // Note: Calling init() is often overkill; calling updateUI() and resetting filters is better.
            updateUI(); 
            
            alert(`TRAKA data successfully restored! ${importedData.length} transactions loaded.`);

        } catch (error) {
            alert(`Failed to import data: ${error.message}. Please check the file format.`);
            console.error('Import Error:', error);
        }
        // Clear the file input
        importFileInput.value = '';
    };
    
    reader.onerror = () => {
        alert('Error reading file.');
        importFileInput.value = '';
    };

    // Start reading the file as plain text
    reader.readAsText(file);
}


/**
 * --- Initial Setup & Data Loading ---
 */
function init() {
    loadTheme();
    transactions = getTransactions();
    populateCategoryOptions('expense'); 
    populateFilterCategoryOptions();
    updateUI();

    // --- Data Management Event Listeners ---
    exportBtn.addEventListener('click', exportData);

    // Link the trigger button to the hidden file input
    importTriggerBtn.addEventListener('click', () => {
        importFileInput.click();
    });

    // Listen for file selection on the hidden input
    importFileInput.addEventListener('change', importData);
    // ---------------------------------------------
}

/**
 * --- UI Update Functions ---
 */
function calculateTotals() {
    const totals = transactions.reduce((acc, t) => {
        const amount = parseFloat(t.amount);
        if (t.type === 'income') {
            acc.income += amount;
        } else {
            acc.expense += amount;
        }
        acc.balance = acc.income - acc.expense;
        return acc;
    }, { balance: 0, income: 0, expense: 0 });

    return totals;
}

function updateSummary(totals) {
    balanceEl.textContent = `$${totals.balance.toFixed(2)}`;
    incomeEl.textContent = `$${totals.income.toFixed(2)}`;
    expenseEl.textContent = `$${totals.expense.toFixed(2)}`;
}

function addTransactionToDOM(transaction) {
    const item = document.createElement('li');
    item.classList.add('transaction-item', `${transaction.type}-item`);
    item.dataset.id = transaction.id;

    const sign = transaction.type === 'income' ? '+' : '-';

    item.innerHTML = `
        <div class="transaction-details">
            <h4>${transaction.description}</h4>
            <small>${transaction.category} • ${new Date(transaction.date).toLocaleDateString()}</small>
        </div>
        <div class="transaction-amount" style="color: var(--${transaction.type}-color);">
            ${sign}$${parseFloat(transaction.amount).toFixed(2)}
        </div>
        <button class="delete-btn" onclick="deleteTransaction('${transaction.id}')">✖</button>
    `;

    // Add to the beginning of the list (most recent first)
    transactionListEl.insertBefore(item, transactionListEl.firstChild);
}

function updateTransactionList(filteredTransactions = transactions) {
    transactionListEl.innerHTML = '';
    // Sort transactions by date (most recent first)
    [...filteredTransactions].sort((a, b) => new Date(b.date) - new Date(a.date)).forEach(addTransactionToDOM);
}

function updateUI() {
    const totals = calculateTotals();
    updateSummary(totals);
    
    // Apply filters before updating the list and charts
    const filteredTransactions = applyFilters(); 
    updateTransactionList(filteredTransactions);
    updateCharts(filteredTransactions); // Pass filtered data to charts
}

/**
 * --- Chart.js Functions ---
 */
function initCharts() {
    // Shared Chart Options
    const sharedOptions = {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        animation: { duration: 1000, easing: 'easeOutQuart' }
    };

    // 1. Mini Bar Chart (Income vs Expense)
    const miniBarCtx = document.getElementById('miniBarChart').getContext('2d');
    miniBarChart = new Chart(miniBarCtx, {
        type: 'bar',
        data: {
            labels: ['Income', 'Expenses'],
            datasets: [{ data: [0, 0] }] 
        },
        options: {
            ...sharedOptions,
            scales: {
                y: { beginAtZero: true, display: false, grid: { display: false } },
                x: { ticks: { color: chartColors.textColor }, grid: { display: false } }
            },
            elements: { bar: { borderRadius: 4 } }
        }
    });

    // 2. Mini Pie Chart (Income vs Expense)
    const miniPieCtx = document.getElementById('miniPieChart').getContext('2d');
    miniPieChart = new Chart(miniPieCtx, {
        type: 'doughnut',
        data: {
            labels: ['Income', 'Expenses'],
            datasets: [{ data: [0, 0] }] 
        },
        options: {
            ...sharedOptions,
            plugins: {
                legend: { position: 'right', labels: { color: chartColors.textColor } },
            }
        }
    });

    // 3. Main Chart (Dynamically Bar or Line)
    const mainBarCtx = document.getElementById('mainBarChart').getContext('2d');
    mainBarChart = new Chart(mainBarCtx, {
        type: 'bar', // Default, will be updated dynamically
        data: { labels: [], datasets: [] },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: true, labels: { color: chartColors.textColor } } },
            scales: {
                x: {
                    stacked: true, 
                    ticks: { color: chartColors.textColor },
                    grid: { color: chartColors.gridColor }
                },
                y: {
                    stacked: true,
                    beginAtZero: true,
                    ticks: { color: chartColors.textColor },
                    grid: { color: chartColors.gridColor }
                }
            },
            animation: { duration: 800, easing: 'easeOutQuart' }
        }
    });
}

function updateCharts(filteredTransactions = transactions) {
    const totals = calculateTotals();
    const incomeTotal = totals.income;
    const expenseTotal = totals.expense;

    // --- Mini Charts Update (using ALL transactions) ---
    miniBarChart.data.datasets[0].data = [incomeTotal, expenseTotal];
    miniBarChart.data.datasets[0].backgroundColor = [chartColors.income, chartColors.expense];
    miniBarChart.update();

    miniPieChart.data.datasets[0].data = [incomeTotal, expenseTotal];
    miniPieChart.data.datasets[0].backgroundColor = [chartColors.income, chartColors.expense];
    miniPieChart.update();

    // --- Main Chart Update (using FILTERED transactions) ---
    updateMainChartData(filteredTransactions);
}

function updateMainChartData(data) {
    const timeframe = timeframeFilter.value;
    const category = categoryFilter.value;

    const processedData = aggregateDataByTimeframe(data, timeframe);

    mainBarChart.data.labels = processedData.labels;
    
    // Define chart options for both bar and line
    const baseOptions = {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: true, labels: { color: chartColors.textColor } } },
        animation: { duration: 800, easing: 'easeOutQuart' }
    };

    const barScales = {
        x: {
            stacked: true,
            ticks: { color: chartColors.textColor },
            grid: { color: chartColors.gridColor }
        },
        y: {
            stacked: true,
            beginAtZero: true,
            ticks: { color: chartColors.textColor },
            grid: { color: chartColors.gridColor }
        }
    };

    const lineScales = {
        x: {
            ticks: { color: chartColors.textColor },
            grid: { color: chartColors.gridColor }
        },
        y: {
            beginAtZero: false, 
            ticks: { color: chartColors.textColor },
            grid: { color: chartColors.gridColor }
        }
    };

    // Dynamically set chart type and options
    if (category !== 'all') {
        // Specific Category: Bar Chart (showing income OR expense for that category)
        mainBarChart.config.type = 'bar';
        mainBarChart.options = { ...baseOptions, scales: barScales };

        const isExpense = CATEGORIES.expense.includes(category);
        const chartTypeColor = isExpense ? chartColors.expense : chartColors.income;
        const chartTypeLabel = isExpense ? 'Expense' : 'Income';

        mainBarChart.data.datasets = [{
            label: `${chartTypeLabel} (${category})`,
            data: isExpense ? processedData.expenseData : processedData.incomeData,
            backgroundColor: chartTypeColor,
            borderRadius: 4,
            stack: 'Stack 0'
        }];
        mainBarChart.options.scales.y.beginAtZero = true; // Ensure positive for single categories
    } else {
        // All Categories: Line Chart (showing net balance trend over time)
        mainBarChart.config.type = 'line';
        mainBarChart.options = { ...baseOptions, scales: lineScales };

        const netData = processedData.labels.map((_, i) => 
            processedData.incomeData[i] - processedData.expenseData[i]
        );

        mainBarChart.data.datasets = [
            {
                label: 'Net Balance',
                data: netData,
                borderColor: chartColors.primary,
                backgroundColor: chartColors.primary + '33', // Area fill
                fill: true, 
                tension: 0.3, // Smooth the line
                pointRadius: 5,
                pointBackgroundColor: chartColors.primary
            }
        ];
        // Ensure stacking is off for line chart
        mainBarChart.options.scales.x.stacked = false;
        mainBarChart.options.scales.y.stacked = false;
        mainBarChart.options.scales.y.beginAtZero = false;
    }

    mainBarChart.update();
}

function aggregateDataByTimeframe(data, timeframe) {
    const aggregated = {};
    let labels = [];

    const getGroupingKey = (date) => {
        const d = new Date(date);
        if (timeframe === '7' || timeframe === '30' || timeframe === 'custom') {
            // Group by day for short timeframes and custom ranges
            return d.toISOString().split('T')[0];
        } else if (timeframe === '365') {
            // Group by month for yearly view
            return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        }
        return d.getFullYear().toString(); // Default to year if necessary
    };

    data.forEach(t => {
        const key = getGroupingKey(t.date);
        if (!aggregated[key]) {
            aggregated[key] = { income: 0, expense: 0 };
        }
        const amount = parseFloat(t.amount);
        if (t.type === 'income') {
            aggregated[key].income += amount;
        } else {
            aggregated[key].expense += amount;
        }
    });

    labels = Object.keys(aggregated).sort();
    const incomeData = labels.map(key => aggregated[key].income);
    const expenseData = labels.map(key => aggregated[key].expense);

    // Format labels for better display
    if (timeframe === '365') {
        labels = labels.map(key => {
            const [year, month] = key.split('-');
            const monthName = new Date(year, parseInt(month) - 1).toLocaleString('default', { month: 'short' });
            return `${monthName} ${year}`;
        });
    }

    return { labels, incomeData, expenseData };
}

/**
 * --- Transaction Logic ---
 */
function addTransaction(e) {
    e.preventDefault();

    const description = document.getElementById('description').value;
    const amount = parseFloat(document.getElementById('amount').value);
    const category = document.getElementById('category').value;
    const type = typeInput.value;

    if (!description || !amount || !category) {
        alert('Please fill out all fields.');
        return;
    }

    const transaction = {
        id: Date.now().toString(),
        description,
        amount: amount.toFixed(2),
        type,
        category,
        date: new Date().toISOString().split('T')[0] // Store as YYYY-MM-DD
    };

    transactions.push(transaction);
    saveTransactions();
    updateUI();
    transactionForm.reset();
    populateCategoryOptions(type); // Keep the current type selection
}

function deleteTransaction(id) {
    transactions = transactions.filter(t => t.id !== id);
    saveTransactions();
    updateUI();
}

function clearAllData() {
    if (confirm('Are you sure you want to clear ALL TRAKA transaction data? This cannot be undone.')) {
        transactions = [];
        localStorage.removeItem(LOCAL_STORAGE_KEY);
        updateUI();
    }
}

/**
 * --- Filtering and Category Helpers ---
 */
function populateCategoryOptions(type) {
    categorySelect.innerHTML = '<option value="">Select Category</option>';
    const categories = CATEGORIES[type] || [];
    categories.forEach(cat => {
        const option = document.createElement('option');
        option.value = cat;
        option.textContent = cat;
        categorySelect.appendChild(option);
    });
}

function populateFilterCategoryOptions() {
    // Ensure only categories present in current transactions are shown, but 'all' must be first
    const categoriesInUse = new Set();
    transactions.forEach(t => categoriesInUse.add(t.category));

    categoryFilter.innerHTML = '<option value="all">All Categories</option>';
    
    // Sort and display categories currently in use
    const sortedCategories = Array.from(categoriesInUse).sort();

    sortedCategories.forEach(cat => {
        if (cat !== 'all') { // Skip 'all' if it somehow got into transactions
            const option = document.createElement('option');
            option.value = cat;
            option.textContent = cat;
            categoryFilter.appendChild(option);
        }
    });

    // Restore the previously selected filter value if it exists in the new list
    const currentFilterValue = categoryFilter.dataset.current || 'all';
    if (document.querySelector(`#category-filter option[value="${currentFilterValue}"]`)) {
        categoryFilter.value = currentFilterValue;
    } else {
         categoryFilter.value = 'all';
    }
}


function applyFilters() {
    const category = categoryFilter.value;
    const timeframe = timeframeFilter.value;
    const startDate = startDateInput.value;
    const endDate = endDateInput.value;
    const now = new Date();

    let filtered = transactions.filter(t => {
        let isMatch = true;
        const transactionDate = new Date(t.date);
        
        // 1. Category Filter: Only include transactions matching the selected category (unless 'all')
        if (category !== 'all' && t.category !== category) {
            isMatch = false;
        }

        // 2. Timeframe Filter
        if (isMatch) {
            if (timeframe === '7') {
                const limit = new Date(now);
                limit.setDate(now.getDate() - 7);
                if (transactionDate < limit) isMatch = false;
            } else if (timeframe === '30') {
                const limit = new Date(now);
                limit.setDate(now.getDate() - 30);
                if (transactionDate < limit) isMatch = false;
            } else if (timeframe === '365') {
                const limit = new Date(now);
                limit.setDate(now.getDate() - 365);
                if (transactionDate < limit) isMatch = false;
            } else if (timeframe === 'custom') {
                if (startDate && transactionDate < new Date(startDate)) isMatch = false;
                // Add one day to end date so it includes transactions from that day
                if (endDate) {
                    const endLimit = new Date(endDate);
                    endLimit.setDate(endLimit.getDate() + 1); 
                    if (transactionDate >= endLimit) isMatch = false;
                }
            }
        }
        return isMatch;
    });

    // Re-populate filter categories based on *all* current transactions
    populateFilterCategoryOptions();
    
    return filtered;
}

/**
 * --- Event Listeners ---
 */
transactionForm.addEventListener('submit', addTransaction);
clearAllBtn.addEventListener('click', clearAllData);
themeToggleBtn.addEventListener('click', toggleTheme);

incomeToggle.addEventListener('click', () => {
    typeInput.value = 'income';
    incomeToggle.classList.add('active');
    expenseToggle.classList.remove('active');
    populateCategoryOptions('income');
});

expenseToggle.addEventListener('click', () => {
    typeInput.value = 'expense';
    expenseToggle.classList.add('active');
    incomeToggle.classList.remove('active');
    populateCategoryOptions('expense');
});

timeframeFilter.addEventListener('change', () => {
    const isCustom = timeframeFilter.value === 'custom';
    dateRangeGroup.classList.toggle('hidden', !isCustom);
    updateUI();
});

startDateInput.addEventListener('change', updateUI);
endDateInput.addEventListener('change', updateUI);

categoryFilter.addEventListener('change', () => {
    categoryFilter.dataset.current = categoryFilter.value; // Store current value
    updateUI();
});


// Initial call to start the app
document.addEventListener('DOMContentLoaded', init);