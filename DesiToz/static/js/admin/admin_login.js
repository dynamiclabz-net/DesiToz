let _csrf = null;
let _urlLogin = null;
let _urlNext = null;

function AdminLoginInit(csrf, urlLogin, urlNext) {
    _csrf = csrf;
    _urlLogin = urlLogin;
    _urlNext = urlNext;

    document.getElementById('loginForm').addEventListener('submit', handleLogin);
    document.getElementById('mobile').addEventListener('input', function (e) { e.target.value = e.target.value.replace(/\D+/g, '').slice(0, 10); });
    document.getElementById('togglePw').addEventListener('click', function () {
        const pw = document.getElementById('password');
        pw.type = pw.type === 'password' ? 'text' : 'password';
    });
    document.getElementById('adTheme').addEventListener('click', function () {
        const dark = document.documentElement.getAttribute('data-bs-theme') !== 'dark';
        document.documentElement.setAttribute('data-bs-theme', dark ? 'dark' : 'light');
        try { localStorage.setItem('dt-admin-theme', dark ? 'dark' : 'light'); } catch (e) { /* ignore */ }
    });
}

function showLoginError(msg) {
    const el = document.getElementById('loginErr');
    el.textContent = msg;
    el.classList.remove('d-none');
}

async function handleLogin(e) {
    e.preventDefault();
    document.getElementById('loginErr').classList.add('d-none');
    const mobile = document.getElementById('mobile').value.trim();
    const password = document.getElementById('password').value;
    if (mobile.length !== 10 || !password) {
        showLoginError('Enter your 10-digit mobile number and password.');
        return;
    }
    const btn = document.getElementById('loginBtn');
    btn.disabled = true;
    btn.textContent = 'Signing in...';

    const [ok, result] = await callApi('POST', _urlLogin, { mobile, password }, _csrf);

    btn.disabled = false;
    btn.textContent = 'Sign in';

    if (!ok || !result || !result.success) {
        showLoginError((result && result.error) || 'Login failed. Please try again.');
        return;
    }
    window.location.href = _urlNext;
}
