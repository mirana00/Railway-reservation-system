
const bookingsContainer = document.getElementById('bookingsContainer');
const bookingCount = document.getElementById('bookingCount');

// Demo passenger ID.
// Later, this will come from the logged-in passenger.
const passengerId = 1;

async function loadBookingHistory() {
    try {
        const response = await fetch(`/api/bookings/${passengerId}`);

        if (!response.ok) {
            throw new Error('Could not load booking history.');
        }

        const bookings = await response.json();

        bookingCount.textContent =
            `${bookings.length} booking(s) found`;

        if (bookings.length === 0) {
            bookingsContainer.innerHTML = `
                <div class="bg-white rounded-xl p-10 text-center shadow-sm">
                    <h3 class="text-xl font-semibold text-slate-700">
                        No bookings yet
                    </h3>
                    <p class="text-slate-500 mt-2">
                        Your future train bookings will appear here.
                    </p>
                    <a href="index.html"
                       class="inline-block mt-5 bg-blue-600 text-white px-6 py-3 rounded-lg">
                        Book a Train
                    </a>
                </div>
            `;
            return;
        }

        bookingsContainer.innerHTML = bookings.map(booking => `
            <div class="bg-white rounded-xl shadow-sm border border-slate-200 p-6">

                <div class="flex flex-wrap justify-between gap-3 border-b pb-4 mb-4">
                    <div>
                        <p class="text-sm text-slate-500">Booking Reference</p>
                        <h3 class="text-lg font-bold text-blue-700">
                            ${booking.booking_reference}
                        </h3>
                    </div>

                    <span class="px-4 py-2 rounded-full text-sm font-semibold
                        ${booking.booking_status === 'Confirmed'
                            ? 'bg-green-100 text-green-700'
                            : 'bg-red-100 text-red-700'}">
                        ${booking.booking_status}
                    </span>
                </div>

                <div class="flex flex-wrap justify-between gap-4 mb-5">
                    <div>
                        <h4 class="text-xl font-bold text-slate-800">
                            ${booking.train_name}
                        </h4>
                        <p class="text-sm text-slate-500">
                            Train ${booking.train_number}
                        </p>
                    </div>

                    <div class="text-sm text-slate-600">
                        Journey: <strong>${formatDate(booking.journey_date)}</strong>
                    </div>
                </div>

                <div class="grid grid-cols-1 md:grid-cols-2 gap-5 mb-5">

                    <div class="bg-slate-50 rounded-lg p-4">
                        <p class="text-sm text-slate-500 mb-2">Journey Route</p>
                        <p class="font-semibold text-slate-800">
                            ${booking.boarding_station}
                            <span class="text-blue-600 mx-2">→</span>
                            ${booking.destination_station}
                        </p>

                        <p class="text-sm text-slate-500 mt-2">
                            ${formatTime(booking.scheduled_departure)}
                            – ${formatTime(booking.scheduled_arrival)}
                        </p>
                    </div>

                    <div class="bg-slate-50 rounded-lg p-4">
                        <p class="text-sm text-slate-500 mb-2">Seat Details</p>
                        <p class="font-semibold text-slate-800">
                            ${booking.class_name}
                        </p>
                        <p class="text-sm text-slate-600 mt-1">
                            Coach ${booking.coach_number}
                            · Seat ${booking.seat_number}
                        </p>
                    </div>

                </div>

                <div class="flex flex-wrap justify-between gap-4 items-center border-t pt-4">

                    <div>
                        <p class="text-sm text-slate-500">Total Fare</p>
                        <p class="text-xl font-bold text-slate-800">
                            ৳${Number(booking.total_amount).toFixed(2)}
                        </p>
                    </div>

                    <div class="text-sm space-y-1">
                        <p>
                            Ticket:
                            <strong>${booking.ticket_status}</strong>
                        </p>
                        <p>
                            Payment:
                            <strong>${booking.payment_status || 'Not available'}</strong>
                        </p>
                        <p>
                            Method:
                            <strong>${booking.payment_method || 'Not available'}</strong>
                        </p>
                    </div>

                                        ${booking.ticket_status === 'Active' ? `
                        <button
                            onclick="cancelTicket(${booking.ticket_id})"
                            class="mt-4 bg-red-600 hover:bg-red-700 text-white px-5 py-2 rounded-lg">
                            Cancel Ticket
                        </button>
                    ` : ''}

                                        ${booking.ticket_status === 'Active' ? `
                        <button
                            onclick="cancelTicket(${booking.ticket_id})"
                            class="mt-4 bg-red-600 hover:bg-red-700 text-white px-5 py-2 rounded-lg">
                            Cancel Ticket
                        </button>
                    ` : ''}

                </div>

            </div>
        `).join('');

    } catch (error) {
        console.error(error);

        bookingsContainer.innerHTML = `
            <p class="text-red-600 bg-white p-6 rounded-xl">
                Could not load booking history. Please try again.
            </p>
        `;
    }
}

function formatDate(date) {
    return new Date(date).toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric'
    });
}

function formatTime(time) {
    return String(time).slice(0, 5);
}

async function cancelTicket(ticketId) {
    const confirmed = confirm(
        'Are you sure you want to cancel this ticket?'
    );

    if (!confirmed) return;

    try {
        const response = await fetch(
            `/api/cancellations/${ticketId}`,
            { method: 'POST' }
        );

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.error);
        }

        alert(
            `Ticket cancelled successfully!\nRefund: ৳${result.refund_amount}\nRefund status: ${result.refund_status}`
        );

        loadBookingHistory();

    } catch (error) {
        alert(error.message);
    }
}

loadBookingHistory();
