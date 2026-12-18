
const token = localStorage.getItem('token');
const user = JSON.parse(localStorage.getItem('user') || 'null');

const message = document.getElementById('message');
const ticketTable = document.getElementById('ticketTable');

if (!token || !user || !['Admin', 'Staff'].includes(user.role)) {
    window.location.href = 'login.html';
}

function escapeHTML(value) {
    return String(value ?? '').replace(/[&<>"']/g, char => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
    })[char]);
}

async function loadTickets() {
    try {
        const response = await fetch('/api/staff/tickets', {
            headers: {
                Authorization: `Bearer ${token}`
            }
        });

        const tickets = await response.json();

        if (!response.ok) {
            throw new Error(tickets.error || 'Could not load tickets.');
        }

        if (tickets.length === 0) {
            message.textContent = 'No tickets found.';
            return;
        }

        message.classList.add('hidden');

        ticketTable.innerHTML = tickets.map(ticket => `
            <tr class="hover:bg-slate-50">

                <td class="p-4">${escapeHTML(ticket.ticket_id)}</td>

                <td class="p-4 font-semibold">
                    ${escapeHTML(ticket.passenger_name)}
                </td>

                <td class="p-4">
                    ${escapeHTML(ticket.booking_reference)}
                </td>

                <td class="p-4">
                    ${escapeHTML(ticket.train_name)}
                    (${escapeHTML(ticket.train_number)})
                </td>

                <td class="p-4">
                    ${escapeHTML(ticket.journey_date)}
                </td>

                <td class="p-4">
                    ${escapeHTML(ticket.boarding_station)}
                    → ${escapeHTML(ticket.destination_station)}
                </td>

                <td class="p-4">
                    ${escapeHTML(ticket.coach_number)}
                    / ${escapeHTML(ticket.seat_number)}
                </td>

                <td class="p-4">
                    ${escapeHTML(ticket.class_name)}
                </td>

                <td class="p-4">
                    ৳${Number(ticket.fare_amount).toFixed(2)}
                </td>

                <td class="p-4">
                    <span class="font-semibold ${
                        ticket.ticket_status === 'Active'
                            ? 'text-green-600'
                            : 'text-red-600'
                    }">
                        ${escapeHTML(ticket.ticket_status)}
                    </span>
                </td>

                <td class="p-4">
                    ${escapeHTML(ticket.payment_status || 'N/A')}
                </td>

            </tr>
        `).join('');

    } catch (error) {
        console.error(error);
        message.textContent = error.message;
        message.classList.add('text-red-600');
    }
}

if (token && user && ['Admin', 'Staff'].includes(user.role)) {
    loadTickets();
}
