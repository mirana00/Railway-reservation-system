
const params = new URLSearchParams(window.location.search);

document.getElementById('trainName').textContent =
    params.get('trainName') || 'Unknown train';

document.getElementById('trainNumber').textContent =
    'Train No: ' + (params.get('trainNumber') || '');

document.getElementById('departure').textContent =
    (params.get('departure') || '').slice(0, 5);

document.getElementById('arrival').textContent =
    (params.get('arrival') || '').slice(0, 5);

document.getElementById('from').textContent =
    params.get('from') || '';

document.getElementById('to').textContent =
    params.get('to') || '';

document.getElementById('journeyDate').textContent =
    'Journey Date: ' + (params.get('date') || '');

document.getElementById('distance').textContent =
    'Distance: ' + (params.get('distance') || '') + ' km';



const runId = params.get('runId');
const classOptions = document.getElementById('classOptions');

let selectedClassId = null;

async function loadClasses() {
    try {
        const response = await fetch(
            `/api/classes?runId=${encodeURIComponent(runId)}`
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || 'Could not load classes.');
        }

        classOptions.innerHTML = '';

        if (data.count === 0) {
            classOptions.textContent =
                'No travel classes are available for this train.';
            return;
        }

        data.classes.forEach(travelClass => {
            const card = document.createElement('button');

            card.type = 'button';
            card.className = 'class-option';

            const name = document.createElement('h3');
            name.textContent = travelClass.class_name;

            const code = document.createElement('p');
            code.textContent = `Class code: ${travelClass.class_code}`;

            card.appendChild(name);
            card.appendChild(code);

            card.addEventListener('click', () => {
                document.querySelectorAll('.class-option')
                    .forEach(option => {
                        option.classList.remove('selected');
                    });

                card.classList.add('selected');
               selectedClassId = travelClass.class_id;
console.log('Selected class:', selectedClassId);

loadSeats();
loadFare();
updateBookingReview();
            });

            classOptions.appendChild(card);
        });

    } catch (error) {
        console.error(error);
        classOptions.textContent = error.message;
    }
}

if (runId) {
    loadClasses();
} else {
    classOptions.textContent = 'Missing train information.';
}



let selectedSeatId = null;

async function loadSeats() {
    const seatOptions = document.getElementById('seatOptions');

    seatOptions.innerHTML = '<p>Loading seats...</p>';
    selectedSeatId = null;

    try {
        const params = new URLSearchParams({
            runId: runId,
            classId: selectedClassId,
            from: paramsFrom(),
            to: paramsTo()
        });

        const response = await fetch(`/api/seats?${params}`);
        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || 'Could not load seats.');
        }

        seatOptions.innerHTML = '';

        if (data.count === 0) {
            seatOptions.textContent = 'No seats found for this class.';
            return;
        }

        let currentCoach = null;
        let seatGrid = null;

        data.seats.forEach(seat => {
            if (seat.coach_number !== currentCoach) {
                currentCoach = seat.coach_number;

                const coachSection = document.createElement('div');
                coachSection.className = 'coach-section';

                const heading = document.createElement('h3');
                heading.textContent = `Coach ${currentCoach}`;

                seatGrid = document.createElement('div');
                seatGrid.className = 'seat-grid';

                coachSection.appendChild(heading);
                coachSection.appendChild(seatGrid);
                seatOptions.appendChild(coachSection);
            }

            const button = document.createElement('button');

            button.type = 'button';
            button.textContent = seat.seat_number;

            if (Number(seat.is_booked) === 1) {
                button.className = 'seat booked';
                button.disabled = true;
            } else {
                button.className = 'seat available';

                button.addEventListener('click', () => {
                    document.querySelectorAll('.seat.selected')
                        .forEach(item => {
                            item.classList.remove('selected');
                        });

                    button.classList.add('selected');
                 selectedSeatId = seat.seat_id;
console.log('Selected seat:', selectedSeatId);
updateBookingReview();
                });
            }

            seatGrid.appendChild(button);
        });

    } catch (error) {
        console.error(error);
        seatOptions.textContent = error.message;
    }
}

function paramsFrom() {
    return params.get('from');
}

function paramsTo() {
    return params.get('to');
}


const passengerSelect = document.getElementById('passengerSelect');

async function loadPassengers() {
    try {
        const response = await fetch('/api/passengers');
        const passengers = await response.json();

        if (!response.ok) {
            throw new Error('Failed to load passengers.');
        }

        passengerSelect.innerHTML =
            '<option value="">Select a passenger</option>';

        passengers.forEach(passenger => {
            const option = document.createElement('option');

            option.value = passenger.passenger_id;
            option.textContent =
                `${passenger.full_name} (${passenger.email})`;

            passengerSelect.appendChild(option);
        });

    } catch (error) {
        console.error(error);
        passengerSelect.innerHTML =
            '<option value="">Could not load passengers</option>';
    }
}

loadPassengers();

let selectedPassengerId = null;
let passengerConfirmed = false;

const confirmPassengerButton =
    document.getElementById('confirmPassenger');

const passengerMessage =
    document.getElementById('passengerMessage');

// Enable confirmation when a passenger is selected
passengerSelect.addEventListener('change', () => {
    selectedPassengerId = null;
    passengerConfirmed = false;

    confirmPassengerButton.disabled =
        !passengerSelect.value;

    passengerMessage.textContent =
        passengerSelect.value
            ? 'Click Confirm Passenger to continue.'
            : 'Please select a passenger.';

    passengerMessage.className = '';
});

// Confirm passenger selection
confirmPassengerButton.addEventListener('click', () => {
    if (!passengerSelect.value) return;

    selectedPassengerId = Number(passengerSelect.value);
    passengerConfirmed = true;

    const selectedName =
        passengerSelect.options[
            passengerSelect.selectedIndex
        ].textContent;

    passengerMessage.textContent =
        `Passenger confirmed: ${selectedName}`;

    passengerMessage.className = 'passenger-success';

    confirmPassengerButton.textContent = 'Passenger Confirmed';
});



async function loadFare() {
    const fareDetails = document.getElementById('fareDetails');

    fareDetails.innerHTML = '<p>Calculating fare...</p>';

    try {
        const fareParams = new URLSearchParams({
            runId: runId,
            classId: selectedClassId,
            from: params.get('from'),
            to: params.get('to'),
            date: params.get('date')
        });

        const response = await fetch(`/api/fare?${fareParams}`);
        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || 'Could not calculate fare.');
        }

        fareDetails.innerHTML = `
            <div class="fare-row">
                <span>Distance</span>
                <strong>${data.distance_km} km</strong>
            </div>

            <div class="fare-row">
                <span>Fare per km</span>
                <strong>৳${data.fare_per_km.toFixed(2)}</strong>
            </div>

            <div class="fare-total">
                <span>Total Ticket Fare</span>
                <strong>৳${data.total_fare.toFixed(2)}</strong>
            </div>
        `;

    } catch (error) {
        console.error(error);
        fareDetails.textContent = error.message;
    }
}



const confirmBookingButton =
    document.getElementById('confirmBooking');

const bookingReview =
    document.getElementById('bookingReview');

const bookingMessage =
    document.getElementById('bookingMessage');

function updateBookingReview() {
    const ready =
        selectedSeatId &&
        selectedPassengerId &&
        passengerConfirmed &&
        selectedClassId;

    confirmBookingButton.disabled = !ready;

    if (!ready) {
        bookingReview.textContent =
            'Select a seat, passenger and travel class first.';
        return;
    }

    bookingReview.innerHTML = `
        <p><strong>Passenger:</strong>
        ${passengerSelect.options[
            passengerSelect.selectedIndex
        ].textContent}</p>

        <p><strong>Travel class:</strong>
        ${selectedClassId}</p>

        <p><strong>Seat ID:</strong>
        ${selectedSeatId}</p>

        <p><strong>Journey:</strong>
        ${params.get('from')} → ${params.get('to')}</p>
    `;
}

// Update review whenever selections change
passengerSelect.addEventListener(
    'change',
    updateBookingReview
);

// Confirm passenger also refreshes the review
confirmPassengerButton.addEventListener(
    'click',
    updateBookingReview
);

// Confirm booking
confirmBookingButton.addEventListener('click', async () => {
    if (
        !selectedPassengerId ||
        !passengerConfirmed ||
        !selectedClassId ||
        !selectedSeatId
    ) {
        return;
    }

    confirmBookingButton.disabled = true;
    confirmBookingButton.textContent = 'Processing...';

    bookingMessage.textContent = '';

    try {
        const response = await fetch('/api/bookings', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                passengerId: selectedPassengerId,
                runId: runId,
                classId: selectedClassId,
                seatId: selectedSeatId,
                from: params.get('from'),
                to: params.get('to'),
                date: params.get('date')
            })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || 'Booking failed.');
        }

        bookingMessage.innerHTML = `
            <h3>Booking Successful!</h3>
            <p>Booking Reference: <strong>
                ${data.booking_reference}
            </strong></p>
            <p>Total Paid: ৳${Number(
                data.total_fare
            ).toFixed(2)}</p>
            <p>Payment Status: ${data.payment_status}</p>
        `;

        bookingMessage.className = 'booking-success';
        confirmBookingButton.textContent = 'Booking Confirmed';

    } catch (error) {
        console.error(error);

        bookingMessage.textContent = error.message;
        bookingMessage.className = 'booking-error';

        confirmBookingButton.disabled = false;
        confirmBookingButton.textContent = 'Try Again';
    }
});
