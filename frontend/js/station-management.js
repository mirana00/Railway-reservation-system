
const token = localStorage.getItem('token');
const user = JSON.parse(localStorage.getItem('user') || 'null');

if (!token || !user || user.role !== 'Admin') {
    window.location.href = 'login.html';
}

const headers = {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${token}`
};

const form = document.getElementById('stationForm');


// LOAD STATIONS
async function loadStations() {
    const table = document.getElementById('stationTable');
    const message = document.getElementById('tableMessage');

    try {
        const response = await fetch('/api/admin/stations', { headers });
        const stations = await response.json();

        if (!response.ok) throw new Error(stations.error);

        message.textContent = '';

        table.innerHTML = stations.map(station => `
            <tr class="border-t">
                <td class="p-3">${station.station_id}</td>
                <td class="p-3">${escapeHTML(station.station_name)}</td>
                <td class="p-3">${escapeHTML(station.city)}</td>
                <td class="p-3 whitespace-nowrap">
                    <button onclick="editStation(${station.station_id})"
                        class="text-blue-700 hover:underline mr-3">
                        Edit
                    </button>

                    <button onclick="deleteStation(${station.station_id})"
                        class="text-red-600 hover:underline">
                        Delete
                    </button>
                </td>
            </tr>
        `).join('');

        if (!stations.length) {
            table.innerHTML = `
                <tr>
                    <td colspan="4" class="p-4 text-center">
                        No stations found.
                    </td>
                </tr>`;
        }

    } catch (error) {
        message.textContent = error.message;
    }
}


// ADD OR UPDATE STATION
form.addEventListener('submit', async (e) => {
    e.preventDefault();

    const id = document.getElementById('stationId').value;

    const station = {
        station_name: document.getElementById('stationName').value.trim(),
        city: document.getElementById('city').value.trim()
    };

    try {
        const response = await fetch(
            id ? `/api/admin/stations/${id}` : '/api/admin/stations',
            {
                method: id ? 'PUT' : 'POST',
                headers,
                body: JSON.stringify(station)
            }
        );

        const data = await response.json();

        if (!response.ok) throw new Error(data.error);

        showMessage(data.message, true);

        resetForm();
        loadStations();

    } catch (error) {
        showMessage(error.message, false);
    }
});


// EDIT STATION
async function editStation(id) {
    try {
        const response = await fetch('/api/admin/stations', { headers });
        const stations = await response.json();

        if (!response.ok) throw new Error(stations.error);

        const station = stations.find(s => s.station_id === id);

        if (!station) throw new Error('Station not found.');

        document.getElementById('stationId').value = station.station_id;
        document.getElementById('stationName').value = station.station_name;
        document.getElementById('city').value = station.city;

        document.getElementById('formTitle').textContent = 'Update Station';
        document.getElementById('submitButton').textContent = 'Save Changes';
        document.getElementById('cancelEdit').classList.remove('hidden');

        window.scrollTo({ top: 0, behavior: 'smooth' });

    } catch (error) {
        alert(error.message);
    }
}


// DELETE STATION
async function deleteStation(id) {
    if (!confirm('Are you sure you want to delete this station?')) return;

    try {
        const response = await fetch(`/api/admin/stations/${id}`, {
            method: 'DELETE',
            headers
        });

        const data = await response.json();

        if (!response.ok) throw new Error(data.error);

        alert(data.message);
        loadStations();

    } catch (error) {
        alert(error.message);
    }
}


// RESET FORM
function resetForm() {
    form.reset();

    document.getElementById('stationId').value = '';
    document.getElementById('formTitle').textContent = 'Add New Station';
    document.getElementById('submitButton').textContent = 'Add Station';
    document.getElementById('cancelEdit').classList.add('hidden');
}

document.getElementById('cancelEdit').addEventListener('click', resetForm);


// MESSAGE
function showMessage(message, success) {
    const element = document.getElementById('formMessage');

    element.textContent = message;
    element.className = `mt-4 text-sm ${
        success ? 'text-green-600' : 'text-red-600'
    }`;
}


// ESCAPE HTML
function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, char => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
    })[char]);
}

loadStations();
