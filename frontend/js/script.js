
const fromSelect = document.getElementById('from');
const toSelect = document.getElementById('to');
const searchForm = document.getElementById('searchForm');
const resultsDiv = document.getElementById('results');

// Load stations from database
async function loadStations() {
    try {
        console.log('Loading stations...');

        const response = await fetch('/api/stations');
        const stations = await response.json();

        console.log('Stations received:', stations);

        stations.forEach(station => {
            const option1 = document.createElement('option');
            option1.value = station.station_name;
            option1.textContent = station.station_name;

            const option2 = option1.cloneNode(true);

            fromSelect.appendChild(option1);
            toSelect.appendChild(option2);
        });

        console.log('Station dropdowns populated!');

    } catch (error) {
        console.error('Station loading error:', error);
    }
}

// Search trains
searchForm.addEventListener('submit', async (event) => {
    event.preventDefault();

    const from = fromSelect.value;
    const to = toSelect.value;
    const date = document.getElementById('date').value;

    resultsDiv.innerHTML = '<p>Searching...</p>';

    try {
        const params = new URLSearchParams({ from, to, date });

        const response = await fetch(`/api/trains?${params}`);
        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || 'Search failed');
        }

        if (data.count === 0) {
            resultsDiv.innerHTML =
                '<p>No trains found for this journey.</p>';
            return;
        }

        resultsDiv.innerHTML = '';

        data.results.forEach(train => {
            const card = document.createElement('div');

            card.className =
                'train-card';

            card.innerHTML = `
    <h3>${train.train_name}</h3>

    <p class="train-number">
        Train No: ${train.train_number}
    </p>

    <div class="train-route">
        <div class="train-time">
            <p>${String(train.scheduled_departure).slice(0, 5)}</p>
            <span>${train.boarding_station}</span>
        </div>

        <div class="train-distance">
            <p>→</p>
            <span>${train.distance_km} km</span>
        </div>

        <div class="train-time">
            <p>${String(train.scheduled_arrival).slice(0, 5)}</p>
            <span>${train.destination_station}</span>
        </div>
    </div>
`;

const bookButton = document.createElement('button');

bookButton.textContent = 'Book Now';
bookButton.className = 'book-button';

bookButton.addEventListener('click', () => {
    const params = new URLSearchParams({
        runId: train.run_id,
        trainName: train.train_name,
        trainNumber: train.train_number,
        from: train.boarding_station,
        to: train.destination_station,
         date: date, // train.journey_date,
        departure: train.scheduled_departure,
        arrival: train.scheduled_arrival,
        distance: train.distance_km
    });

    window.location.href = `booking.html?${params.toString()}`;
});

card.appendChild(bookButton);
            resultsDiv.appendChild(card);
        });

    } catch (error) {
        console.error(error);
        resultsDiv.innerHTML =
            `<p class="text-red-600">${error.message}</p>`;
    }
});

// Start loading stations
loadStations();
