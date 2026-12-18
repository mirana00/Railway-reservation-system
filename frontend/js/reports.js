
const API = '/api/admin/reports';

const token = localStorage.getItem('token');
const user = JSON.parse(localStorage.getItem('user') || 'null');

// Protect page
if (!token || !user || user.role !== 'Admin') {
    alert('Admin access required.');
    window.location.href = 'login.html';
    throw new Error('Unauthorized access');
}

const headers = {
    'Authorization': `Bearer ${token}`
};

const fromDate = document.getElementById('fromDate');
const toDate = document.getElementById('toDate');
const trainFilter = document.getElementById('trainFilter');
const statusFilter = document.getElementById('statusFilter');

const bookingTable = document.getElementById('bookingTable');
const revenueTable = document.getElementById('revenueTable');
const occupancyTable = document.getElementById('occupancyTable');

const totalRevenue = document.getElementById('totalRevenue');
const totalPayments = document.getElementById('totalPayments');
const pendingAmount = document.getElementById('pendingAmount');


// Currency formatter
function formatMoney(value) {
    return `৳ ${Number(value || 0).toLocaleString('en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    })}`;
}


// Fetch API data
async function fetchReport(endpoint) {
    const response = await fetch(endpoint, { headers });

    if (response.status === 401 || response.status === 403) {
        alert('Session expired or access denied. Please login again.');
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        window.location.href = 'login.html';
        throw new Error('Unauthorized');
    }

    if (!response.ok) {
        throw new Error(`Request failed: ${response.status}`);
    }

    return response.json();
}


// Date parameters
function getDateParams() {
    const params = new URLSearchParams();

    if (fromDate.value) params.append('fromDate', fromDate.value);
    if (toDate.value) params.append('toDate', toDate.value);

    return params.toString();
}


// Load trains
async function loadTrains() {
    try {
        const trains = await fetchReport('/api/admin/trains');

        trains.forEach(train => {
            const option = document.createElement('option');
            option.value = train.train_id;
            option.textContent =
                `${train.train_name} (${train.train_number})`;

            trainFilter.appendChild(option);
        });

    } catch (error) {
        console.error('Train loading error:', error);
    }
}


// BOOKING REPORT
async function loadBookingReport() {
    bookingTable.innerHTML =
        '<tr><td colspan="10">Loading...</td></tr>';

    try {
        const params = new URLSearchParams(getDateParams());

        if (trainFilter.value) {
            params.append('trainId', trainFilter.value);
        }

        if (statusFilter.value) {
            params.append('status', statusFilter.value);
        }

        const data = await fetchReport(
            `${API}/bookings?${params.toString()}`
        );

        if (!data.length) {
            bookingTable.innerHTML =
                '<tr><td colspan="10">No bookings found.</td></tr>';
            return;
        }

        bookingTable.innerHTML = data.map(row => `
            <tr>
                <td>${row.booking_reference}</td>
                <td>${row.passenger_name}</td>
                <td>${row.train_name} (${row.train_number})</td>
                <td>${formatDate(row.journey_date)}</td>
                <td>${row.scheduled_departure}</td>
                <td>${row.scheduled_arrival}</td>
                <td>${row.ticket_count}</td>
                <td>${formatMoney(row.total_amount)}</td>
                <td>${row.booking_status}</td>
                <td>${formatDateTime(row.booking_date)}</td>
            </tr>
        `).join('');

    } catch (error) {
        console.error('Booking report error:', error);

        bookingTable.innerHTML =
            '<tr><td colspan="10">Failed to load booking report.</td></tr>';
    }
}


// REVENUE REPORT
async function loadRevenueReport() {
    revenueTable.innerHTML =
        '<tr><td colspan="4">Loading...</td></tr>';

    try {
        const query = getDateParams();

        const data = await fetchReport(
            `${API}/revenue?${query}`
        );

        // Update revenue summary cards
        totalRevenue.textContent =
            formatMoney(data.summary.total_revenue);

        totalPayments.textContent =
            Number(data.summary.total_payments || 0);

        pendingAmount.textContent =
            formatMoney(data.summary.pending_or_failed_amount);

        // Payment breakdown
        if (!data.breakdown.length) {
            revenueTable.innerHTML =
                '<tr><td colspan="4">No payment records found.</td></tr>';
            return;
        }

        revenueTable.innerHTML = data.breakdown.map(row => `
            <tr>
                <td>${row.payment_method}</td>
                <td>${row.payment_status}</td>
                <td>${row.payment_count}</td>
                <td>${formatMoney(row.total_amount)}</td>
            </tr>
        `).join('');

    } catch (error) {
        console.error('Revenue report error:', error);

        revenueTable.innerHTML =
            '<tr><td colspan="4">Failed to load revenue report.</td></tr>';
    }
}


// TRAIN OCCUPANCY REPORT
async function loadOccupancyReport() {
    occupancyTable.innerHTML =
        '<tr><td colspan="6">Loading...</td></tr>';

    try {
        const query = getDateParams();

        const data = await fetchReport(
            `${API}/occupancy?${query}`
        );

        if (!data.length) {
            occupancyTable.innerHTML =
                '<tr><td colspan="6">No train runs found.</td></tr>';
            return;
        }

        occupancyTable.innerHTML = data.map(row => `
            <tr>
                <td>${row.train_name}</td>
                <td>${row.train_number}</td>
                <td>${formatDate(row.journey_date)}</td>
                <td>${row.total_seats}</td>
                <td>${row.booked_seats}</td>
                <td>${Number(row.occupancy_percentage).toFixed(2)}%</td>
            </tr>
        `).join('');

    } catch (error) {
        console.error('Occupancy report error:', error);

        occupancyTable.innerHTML =
            '<tr><td colspan="6">Failed to load occupancy report.</td></tr>';
    }
}


// LOAD ALL REPORTS
async function loadAllReports() {
    await Promise.all([
        loadBookingReport(),
        loadRevenueReport(),
        loadOccupancyReport()
    ]);
}


// DATE FORMATTING
function formatDate(value) {
    if (!value) return '-';

    const date = new Date(value);
    return Number.isNaN(date.getTime())
        ? '-'
        : date.toLocaleDateString();
}

function formatDateTime(value) {
    if (!value) return '-';

    const date = new Date(value);
    return Number.isNaN(date.getTime())
        ? '-'
        : date.toLocaleString();
}


// APPLY FILTERS
document.getElementById('filterBtn').addEventListener('click', () => {

    if (fromDate.value && toDate.value &&
        fromDate.value > toDate.value) {

        alert('From date cannot be later than To date.');
        return;
    }

    loadAllReports();
});


// RESET FILTERS
document.getElementById('resetBtn').addEventListener('click', () => {

    fromDate.value = '';
    toDate.value = '';
    trainFilter.value = '';
    statusFilter.value = '';

    loadAllReports();
});


// INITIALIZE
async function initializeReports() {
    await loadTrains();
    await loadAllReports();
}

initializeReports();
