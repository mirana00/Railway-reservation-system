
const token = localStorage.getItem('token');
const user = JSON.parse(localStorage.getItem('user') || 'null');

if (!token || !user || user.role !== 'Admin') {
    window.location.href = 'login.html';
}

const headers = {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${token}`
};

const form = document.getElementById('trainForm');

async function loadTrains() {
    const table = document.getElementById('trainTable');
    const message = document.getElementById('tableMessage');

    try {
        const response = await fetch('/api/admin/trains', { headers });
        const trains = await response.json();

        if (!response.ok) throw new Error(trains.error);

        message.textContent = '';

        table.innerHTML = trains.map(train => `
            <tr class="border-t">
                <td class="p-3">${train.train_id}</td>
                <td class="p-3">${escapeHTML(train.train_name)}</td>
                <td class="p-3">${escapeHTML(train.train_number)}</td>
                <td class="p-3">${escapeHTML(train.train_type || '-')}</td>
                <td class="p-3 font-semibold ${train.operational_status === 'Active' ? 'text-green-600' : 'text-red-600'}">
                    ${escapeHTML(train.operational_status || '-')}
                </td>
                <td class="p-3 whitespace-nowrap">
                    <button onclick="editTrain(${train.train_id})"
                        class="text-blue-700 hover:underline mr-3">Edit</button>
                    <button onclick="deleteTrain(${train.train_id})"
                        class="text-red-600 hover:underline">Delete</button>
                </td>
            </tr>
        `).join('');

        if (!trains.length) {
            table.innerHTML = '<tr><td colspan="6" class="p-4 text-center">No trains found.</td></tr>';
        }

    } catch (error) {
        message.textContent = error.message;
    }
}


// Add or update
form.addEventListener('submit', async (e) => {
    e.preventDefault();

    const id = document.getElementById('trainId').value;

    const train = {
        train_name: document.getElementById('trainName').value.trim(),
        train_number: document.getElementById('trainNumber').value.trim(),
        train_type: document.getElementById('trainType').value.trim(),
        operational_status: document.getElementById('status').value
    };

    try {
        const response = await fetch(
            id ? `/api/admin/trains/${id}` : '/api/admin/trains',
            {
                method: id ? 'PUT' : 'POST',
                headers,
                body: JSON.stringify(train)
            }
        );

        const data = await response.json();

        if (!response.ok) throw new Error(data.error);

        showMessage(data.message, true);
        resetForm();
        loadTrains();

    } catch (error) {
        showMessage(error.message, false);
    }
});


// Edit train
async function editTrain(id) {
    try {
        const response = await fetch('/api/admin/trains', { headers });
        const trains = await response.json();

        if (!response.ok) throw new Error(trains.error);

        const train = trains.find(t => t.train_id === id);
        if (!train) throw new Error('Train not found.');

        document.getElementById('trainId').value = train.train_id;
        document.getElementById('trainName').value = train.train_name;
        document.getElementById('trainNumber').value = train.train_number;
        document.getElementById('trainType').value = train.train_type || '';
        document.getElementById('status').value = train.operational_status || 'Active';

        document.getElementById('formTitle').textContent = 'Update Train';
        document.getElementById('submitButton').textContent = 'Save Changes';
        document.getElementById('cancelEdit').classList.remove('hidden');

        window.scrollTo({ top: 0, behavior: 'smooth' });

    } catch (error) {
        alert(error.message);
    }
};


// Delete train
async function deleteTrain(id) {
    if (!confirm('Are you sure you want to delete this train?')) return;

    try {
        const response = await fetch(`/api/admin/trains/${id}`, {
            method: 'DELETE',
            headers
        });

        const data = await response.json();

        if (!response.ok) throw new Error(data.error);

        alert(data.message);
        loadTrains();

    } catch (error) {
        alert(error.message);
    }
}


// Reset form
function resetForm() {
    form.reset();
    document.getElementById('trainId').value = '';
    document.getElementById('formTitle').textContent = 'Add New Train';
    document.getElementById('submitButton').textContent = 'Add Train';
    document.getElementById('cancelEdit').classList.add('hidden');
}

document.getElementById('cancelEdit').addEventListener('click', resetForm);


function showMessage(message, success) {
    const element = document.getElementById('formMessage');
    element.textContent = message;
    element.className = `mt-4 text-sm ${success ? 'text-green-600' : 'text-red-600'}`;
}


function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, char => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
    })[char]);
}

loadTrains();
