const loginForm = document.getElementById('loginForm');
if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const { error } = await window.supabase.auth.signInWithPassword({
            email: document.getElementById('email').value,
            password: document.getElementById('password').value
        });
        if (error) alert(error.message); else window.location.href = 'index.html';
    });
}

const signupForm = document.getElementById('signupForm');
if (signupForm) {
    signupForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const { error } = await window.supabase.auth.signUp({
            email: document.getElementById('email').value,
            password: document.getElementById('password').value,
            options: { data: { full_name: document.getElementById('name').value } }
        });
        if (error) alert(error.message); else { alert("Account created! Please login."); window.location.href = 'login.html'; }
    });
}