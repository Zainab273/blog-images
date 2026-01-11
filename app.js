let currentUser = null;

// 1. Initial Auth Check
async function checkUser() {
    const { data: { session } } = await window.supabase.auth.getSession();
    if (!session) {
        window.location.href = 'login.html';
    } else {
        currentUser = session.user;
        fetchBlogs('All');
    }
}

// 2. Section Toggling (Home vs Profile)
function showSection(sec) {
    document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
    document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
    
    document.getElementById(sec + 'Section').classList.add('active');
    document.getElementById('nav-' + sec).classList.add('active');
    
    if (sec === 'profile') {
        loadProfile(); 
    } else {
        fetchBlogs('All');
    }
}

// 3. Fetch Blogs (Global Feed)
async function fetchBlogs(cat) {
    const feed = document.getElementById('blogFeed');
    feed.innerHTML = "<div style='text-align:center; padding:40px;'>Loading stories...</div>";
    
    document.querySelectorAll('.cat-item').forEach(l => l.classList.remove('active'));
    const pill = document.getElementById('cat-' + cat);
    if(pill) pill.classList.add('active');

    let q = window.supabase.from('blogs').select('*').order('created_at', {ascending: false});
    if (cat !== 'All') q = q.eq('category', cat);
    
    const { data } = await q;
    renderList(data, feed);
}

// 4. Shared Render Logic
function renderList(blogs, container) {
    container.innerHTML = "";
    if (!blogs || blogs.length === 0) { 
        container.innerHTML = "<p style='grid-column:1/-1; text-align:center; padding:40px; color:gray;'>No stories here yet.</p>"; 
        return; 
    }
    
    blogs.forEach(b => {
        const isOwner = b.user_id === currentUser.id;
        const excerpt = b.content.substring(0, 100) + "...";
        const authorName = b.author_name || "User";

        container.innerHTML += `
        <div class="post-card">
            <div class="post-img-wrap">
                ${b.image_url ? `<img src="${b.image_url}" class="post-img" onclick="viewPost('${b.id}')">` : `<div style="height:100%; background:#f1f5f9;"></div>`}
            </div>
            <div class="post-content">
                <span class="post-tag">${b.category}</span>
                <h2 class="post-title" onclick="viewPost('${b.id}')">${b.title}</h2>
                <p class="post-desc">${excerpt}</p>
                <div class="post-footer">
                    <div class="user-info">
                        <img src="https://ui-avatars.com/api/?name=${authorName}&background=random" class="avatar-sm" style="border-radius:50%">
                        <div style="font-size:0.8rem; font-weight:700;">${authorName}</div>
                    </div>
                    <div style="display:flex; gap:10px;">
                        ${isOwner ? `
                            <button onclick="editPost('${b.id}')" style="color:blue; border:none; background:none; cursor:pointer; font-weight:700; font-size:0.75rem;">EDIT</button>
                            <button onclick="deletePost('${b.id}')" style="color:red; border:none; background:none; cursor:pointer; font-weight:700; font-size:0.75rem;">DEL</button>
                        ` : ''}
                        <button class="btn-view" onclick="viewPost('${b.id}')">VIEW</button>
                    </div>
                </div>
            </div>
        </div>`;
    });
}

// 5. Profile Management (FIXED)
async function loadProfile() {
    const hero = document.getElementById('profileHero');
    hero.innerHTML = "Loading profile...";
    
    // Profiles table se data layen
    const { data: p } = await window.supabase.from('profiles').select('*').eq('id', currentUser.id).single();
    
    const name = p?.full_name || currentUser.user_metadata.full_name || "User";
    const avatar = p?.avatar_url || "https://ui-avatars.com/api/?name=" + name;
    
    hero.innerHTML = `
        <img src="${avatar}" class="avatar-lg" style="width:120px; height:120px; border-radius:50%; object-fit:cover; margin-bottom:15px; border:4px solid white; box-shadow:0 5px 15px rgba(0,0,0,0.1);">
        <h1 style="font-size:2rem; font-weight:800;">${name}</h1>
        <p style="color:gray; margin: 10px 0 20px; max-width:500px; margin-left:auto; margin-right:auto;">${p?.bio || 'No bio added yet. Tell your story to the world.'}</p>
        <button class="btn-primary" style="width:auto; padding:10px 25px;" onclick="openProfileModal()">Edit Profile Details</button>
    `;

    // Sirf is user ke posts layen
    const feed = document.getElementById('userBlogFeed');
    feed.innerHTML = "Loading your stories...";
    const { data: myBlogs } = await window.supabase.from('blogs').select('*').eq('user_id', currentUser.id).order('created_at', {ascending: false});
    renderList(myBlogs, feed);
}

async function saveProfile() {
    const btn = document.getElementById('pBtn');
    const file = document.getElementById('pAvatar').files[0];
    const name = document.getElementById('pName').value;
    const bio = document.getElementById('pBio').value;

    btn.innerText = "Saving...";
    btn.disabled = true;

    try {
        let url = null;
        if (file) {
            const fileName = `avatar_${currentUser.id}_${Date.now()}`;
            await window.supabase.storage.from('blog-images').upload(fileName, file);
            url = (window.supabase.storage.from('blog-images').getPublicUrl(fileName)).data.publicUrl;
        }

        const updates = { 
            id: currentUser.id, 
            full_name: name, 
            bio: bio 
        };
        if (url) updates.avatar_url = url;

        const { error } = await window.supabase.from('profiles').upsert(updates);
        if (error) throw error;

        closeProfileModal();
        loadProfile();
    } catch (e) {
        alert(e.message);
    } finally {
        btn.innerText = "Save Profile";
        btn.disabled = false;
    }
}

// 6. Blog Management
async function saveBlogPost() {
    const btn = document.getElementById('saveBtn');
    const id = document.getElementById('editBlogId').value;
    const file = document.getElementById('postImage').files[0];
    
    btn.innerText = "Processing..."; 
    btn.disabled = true;

    try {
        let url = null;
        if (file) {
            const name = `blog_${Date.now()}`;
            await window.supabase.storage.from('blog-images').upload(name, file);
            url = (window.supabase.storage.from('blog-images').getPublicUrl(name)).data.publicUrl;
        }

        const data = {
            title: document.getElementById('postTitle').value,
            category: document.getElementById('postCategory').value,
            content: document.getElementById('postContent').value,
            read_time: document.getElementById('readTime').value,
            user_id: currentUser.id,
            author_name: currentUser.user_metadata.full_name || 'User'
        };
        if (url) data.image_url = url;

        if (id) {
            await window.supabase.from('blogs').update(data).eq('id', id);
        } else {
            await window.supabase.from('blogs').insert([data]);
        }

        closeBlogModal(); 
        fetchBlogs('All');
    } catch (e) { 
        alert(e.message); 
    } finally { 
        btn.innerText = "Publish Now"; 
        btn.disabled = false; 
    }
}

async function editPost(id) {
    const { data: b } = await window.supabase.from('blogs').select('*').eq('id', id).single();
    if (b) {
        document.getElementById('modalTitle').innerText = "Edit Story";
        document.getElementById('editBlogId').value = b.id;
        document.getElementById('postTitle').value = b.title;
        document.getElementById('postCategory').value = b.category;
        document.getElementById('postContent').value = b.content;
        openBlogModal();
    }
}

async function deletePost(id) {
    if(confirm("Delete this story?")) {
        await window.supabase.from('blogs').delete().eq('id', id);
        fetchBlogs('All');
    }
}

async function viewPost(id) {
    const { data: b } = await window.supabase.from('blogs').select('*').eq('id', id).single();
    document.getElementById('viewModal').style.display = 'flex';
    document.getElementById('viewData').innerHTML = `
        <span class="post-tag">${b.category}</span>
        <h1 style="font-size:3.5rem; line-height:1.1; margin:20px 0;">${b.title}</h1>
        <p style="color:gray; margin-bottom:40px;">By <b>${b.author_name}</b> • ${new Date(b.created_at).toDateString()}</p>
        ${b.image_url ? `<img src="${b.image_url}" style="width:100%; border-radius:24px; margin-bottom:40px; height:auto; max-height:450px; object-fit:cover;">` : ''}
        <div style="font-size:1.25rem; line-height:1.8; white-space:pre-wrap; color:#334155;">${b.content}</div>
    `;
}

// 7. Helpers (Open/Close Modals)
function openBlogModal() { document.getElementById('blogModal').style.display = 'flex'; }
function closeBlogModal() { 
    document.getElementById('blogModal').style.display = 'none'; 
    document.getElementById('editBlogId').value = ""; 
    document.getElementById('postTitle').value = "";
    document.getElementById('postContent').value = "";
}

function openProfileModal() { 
    document.getElementById('profileModal').style.display = 'flex'; 
    // Current details fill karein
    window.supabase.from('profiles').select('*').eq('id', currentUser.id).single().then(({data}) => {
        if(data) {
            document.getElementById('pName').value = data.full_name || "";
            document.getElementById('pBio').value = data.bio || "";
        }
    });
}
function closeProfileModal() { document.getElementById('profileModal').style.display = 'none'; }

function closeView() { document.getElementById('viewModal').style.display = 'none'; }

async function handleLogout() { 
    await window.supabase.auth.signOut(); 
    window.location.href = 'login.html'; 
}

// Init App
document.addEventListener('DOMContentLoaded', checkUser);