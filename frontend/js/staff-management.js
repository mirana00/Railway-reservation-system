
const token = localStorage.getItem('token');
const user = JSON.parse(localStorage.getItem('user') || 'null');

if (!token || !user || user.role !== 'Admin') {
    window.location.href = 'login.html';
}

const headers = {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${token}`
};


// Load staff accounts
async function loadStaff() {
    const table = document.getElementById('staffTable');
    const message = document.getElementById('tableMessage');

    message.textContent = '';

    try {
        const response = await fetch('/api/admin/staff', { headers });
        const staff = await response.json();

        if (!response.ok) throw new Error(staff.error);

        if (staff.length === 0) {
            table.innerHTML = `
                <tr>
                    <td colspan="6" class="p-4 text-center">No accounts found.</td>
                </tr>`;
            return;
        }

        table.innerHTML = staff.map(member => `
            <tr class="border-t">
                <td class="p-3">${member.staff_id}</td>
                <td class="p-3">${escapeHTML(member.full_name)}</td>
                <td class="p-3">${escapeHTML(member.username)}</td>
                <td class="p-3">${member.role}</td>
                <td class="p-3">
                    <span class="${member.account_status === 'Active'
                        ? 'text-green-600' : 'text-red-600'} font-semibold">
                        ${member.account_status}
                    </span>
                </td>
                <td class="p-3">
                    <button
                        onclick="changeStatus(${member.staff_id}, '${member.account_status}')"
                        class="text-blue-700 hover:underline">
                        ${member.account_status === 'Active' ? 'Deactivate' : 'Activate'}
                    </button>
                </td>
            </tr>
        `).join('');

    } catch (error) {
        message.textContent = error.message || 'Could not load accounts.';
    }
}


// Create account
document.getElementById('staffForm').addEventListener('submit', async (e) => {
    e.preventDefault();

    const formMessage = document.getElementById('formMessage');

    const account = {
        fullName: document.getElementById('fullName').value.trim(),
        username: document.getElementById('username').value.trim(),
        password: document.getElementById('password').value,
        role: document.getElementById('role').value
    };

    try {
        const response = await fetch('/api/admin/staff', {
            method: 'POST',
            headers,
            body: JSON.stringify(account)
        });

        const data = await response.json();

        if (!response.ok) throw new Error(data.error);

        formMessage.className = 'mt-4 text-sm text-green-600';
        formMessage.textContent = data.message;

        e.target.reset();
        loadStaff();

    } catch (error) {
        formMessage.className = 'mt-4 text-sm text-red-600';
        formMessage.textContent = error.message;
    }
});


// Activate / deactivate account
async function changeStatus(id, currentStatus) {
    const newStatus = currentStatus === 'Active' ? 'Inactive' : 'Active';

    if (!confirm(`Are you sure you want to ${newStatus.toLowerCase()} this account?`)) {
        return;
    }

    try {
        const response = await fetch(`/api/admin/staff/${id}/status`, {
            method: 'PATCH',
            headers,
            body: JSON.stringify({ status: newStatus })
        });

        const data = await response.json();

        if (!response.ok) throw new Error(data.error);

        alert(data.message);
        loadStaff();

    } catch (error) {
        alert(error.message);
    }
}


// Escape database text before inserting into HTML
function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, char => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
    })[char]);
}

loadStaff();
