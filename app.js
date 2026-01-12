let currentUser = null;
let allBlogsCache = [];
let currentPostId = null; // UPDATED: Track current post for comments/likes

// 1. App Initialization
async function initApp() {
    const { data: { session } } = await window.supabase.auth.getSession();
    currentUser = session?.user || null;
    
    updateUI();
    fetchBlogs('All');

    window.supabase.auth.onAuthStateChange((_event, session) => {
        currentUser = session?.user || null;
        updateUI();
    });

    window.onscroll = function() {
        let winScroll = document.body.scrollTop || document.documentElement.scrollTop;
        let height = document.documentElement.scrollHeight - document.documentElement.clientHeight;
        const bar = document.getElementById("progressBar");
        if(bar) bar.style.width = (winScroll / height) * 100 + "%";
    };
}

// 2. UI & Navigation
function updateUI() {
    const authBox = document.getElementById('authButtons');
    const navProfile = document.getElementById('nav-profile');

    if (currentUser) {
        navProfile.classList.remove('hidden');
        authBox.innerHTML = `<button onclick="handleLogout()" class="btn-ghost" style="border-color:#ef4444; color:#ef4444;">Logout</button>`;
    } else {
        navProfile.classList.add('hidden');
        authBox.innerHTML = `<a href="login.html" class="btn-ghost" style="text-decoration:none;">Login</a>`;
    }
}

function showSection(sec) {
    if (sec === 'profile' && !currentUser) return showToast("Login Required", "error");

    document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
    document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
    
    if(sec === 'profile') {
        document.body.classList.add('profile-mode');
        loadProfile();
    } else {
        document.body.classList.remove('profile-mode');
        fetchBlogs('All');
    }

    document.getElementById(sec + 'Section').classList.add('active');
    const navItem = document.getElementById('nav-' + sec);
    if(navItem) navItem.classList.add('active');
}

// 3. Fetch Blogs
async function fetchBlogs(cat) {
    const feed = document.getElementById('blogFeed');
    
    // Skeleton Loader
    feed.innerHTML = Array(6).fill(0).map(() => `
        <div class="post-card" style="pointer-events:none;">
            <div class="skeleton" style="height:200px; width:100%;"></div>
            <div style="padding:20px;">
                <div class="skeleton" style="height:20px; width:70%; margin-bottom:10px;"></div>
                <div class="skeleton" style="height:15px; width:90%;"></div>
            </div>
        </div>
    `).join('');

    document.querySelectorAll('.cat-item').forEach(l => l.classList.remove('active'));
    const safeId = 'cat-' + cat.replace(/\s+/g, '_');
    const pill = document.getElementById(safeId);
    if(pill) pill.classList.add('active');
    else document.getElementById('cat-All')?.classList.add('active');

    let q = window.supabase.from('blogs').select('*').order('created_at', {ascending: false});
    const { data, error } = await q;

    if(error) return showToast("Network Error", "error");

    if (cat === 'All') {
        allBlogsCache = data;
        updateSidebar(data);
        renderList(data, feed);
    } else {
        const filtered = data.filter(b => b.category.trim().toLowerCase() === cat.trim().toLowerCase());
        renderList(filtered, feed);
    }
}

function updateSidebar(blogs) {
    const container = document.getElementById('dynamicCategoryList');
    const counts = {};
    blogs.forEach(b => { if(b.category) counts[b.category.trim()] = (counts[b.category.trim()] || 0) + 1; });
    const sortedCats = Object.keys(counts).sort((a,b) => counts[b] - counts[a]);

    container.innerHTML = '';
    sortedCats.forEach(cat => {
        const safeId = 'cat-' + cat.replace(/\s+/g, '_');
        container.innerHTML += `<div class="cat-item" id="${safeId}" onclick="fetchBlogs('${cat}')"><ion-icon name="radio-button-on-outline" style="color:var(--neon-blue)"></ion-icon> ${cat}</div>`;
    });
}

function renderList(blogs, container) {
    container.innerHTML = "";
    if (!blogs || blogs.length === 0) return container.innerHTML = "<p style='width:100%; text-align:center; color:#555;'>No signals detected.</p>";
    
    blogs.forEach(b => {
        const isOwner = currentUser && b.user_id === currentUser.id;
        const excerpt = b.content.replace(/<[^>]*>?/gm, '').substring(0, 100) + "...";
        const authorName = b.author_name || "Agent";
        
        container.innerHTML += `
        <div class="post-card">
            <div class="post-img-wrap" onclick="viewPost('${b.id}')">
                ${b.image_url ? `<img src="${b.image_url}" class="post-img">` : `<div style="height:100%; background:linear-gradient(45deg, #111, #222);"></div>`}
            </div>
            <div class="post-content">
                <span class="post-tag">${b.category}</span>
                <h3 class="post-title" onclick="viewPost('${b.id}')">${b.title}</h3>
                <p class="post-desc">${excerpt}</p>
                <div style="display:flex; justify-content:space-between; align-items:center; margin-top:auto; padding-top:15px; border-top:1px solid #222;">
                    <div style="display:flex; align-items:center; gap:8px;">
                        <img src="https://ui-avatars.com/api/?name=${authorName}&background=00f3ff&color=000" style="width:25px; height:25px; border-radius:50%;">
                        <span style="font-size:0.8rem; color:#888;">${authorName}</span>
                    </div>
                    ${isOwner ? `
                        <div style="display:flex; gap:10px;">
                            <button onclick="editPost('${b.id}')" style="color:var(--neon-blue); background:none; border:none; cursor:pointer;"><ion-icon name="create-outline" style="font-size:1.2rem;"></ion-icon></button>
                            <button onclick="deletePost('${b.id}')" style="color:#ef4444; background:none; border:none; cursor:pointer;"><ion-icon name="trash-outline" style="font-size:1.2rem;"></ion-icon></button>
                        </div>
                    ` : ''}
                </div>
            </div>
        </div>`;
    });
}

// 4. Create/Edit Post
async function editPost(id) {
    const { data: b } = await window.supabase.from('blogs').select('*').eq('id', id).single();
    document.getElementById('editBlogId').value = b.id;
    document.getElementById('postTitle').value = b.title;
    document.getElementById('postCategory').value = b.category;
    document.getElementById('postContent').value = b.content;
    document.getElementById('saveBtn').innerText = "Update Signal";
    document.getElementById('blogModal').style.display = 'flex';
}

async function saveBlogPost() {
    const btn = document.getElementById('saveBtn');
    const id = document.getElementById('editBlogId').value;
    const title = document.getElementById('postTitle').value;
    const category = document.getElementById('postCategory').value.trim();
    const content = document.getElementById('postContent').value;
    const file = document.getElementById('postImage').files[0];
    
    if(!title || !category || !content) return showToast("Fields Empty", "error");
    btn.innerText = "Processing..."; btn.disabled = true;

    try {
        let url = null;
        if (file) {
            const name = `neon_${Date.now()}`;
            await window.supabase.storage.from('blog-images').upload(name, file);
            url = (window.supabase.storage.from('blog-images').getPublicUrl(name)).data.publicUrl;
        }

        const data = { title, category, content, user_id: currentUser.id, author_name: currentUser.user_metadata.full_name || 'Agent' };
        if (url) data.image_url = url;

        if (id) {
            await window.supabase.from('blogs').update(data).eq('id', id);
            showToast("Signal Updated!");
        } else {
            await window.supabase.from('blogs').insert([data]);
            showToast("Signal Broadcasted!");
        }
        closeBlogModal();
        if(document.body.classList.contains('profile-mode')) loadProfile(); else fetchBlogs('All');
    } catch (e) { showToast(e.message, "error"); }
    finally { btn.innerText = "Publish"; btn.disabled = false; }
}

// 5. VIEW POST (Updated with Likes & Comments)
async function viewPost(id) {
    currentPostId = id;
    const modal = document.getElementById('viewModal');
    modal.style.display = 'flex';
    
    // Initial Loader
    document.getElementById('viewData').innerHTML = "<div class='skeleton' style='height:300px'></div>";
    
    // Fetch Data
    const { data: b } = await window.supabase.from('blogs').select('*').eq('id', id).single();
    
    // Likes Count
    const { count } = await window.supabase.from('likes').select('*', { count: 'exact', head: true }).eq('blog_id', id);
    
    // Check if Liked by User
    let isLiked = false;
    if (currentUser) {
        const { data: liked } = await window.supabase.from('likes').select('*').eq('blog_id', id).eq('user_id', currentUser.id).single();
        if(liked) isLiked = true;
    }

    // Render HTML (With Like Button and Comment Section)
    document.getElementById('viewData').innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:20px;">
            <span style="color:var(--neon-blue); border:1px solid var(--neon-blue); padding:5px 15px; border-radius:50px;">${b.category}</span>
            <button id="likeBtn" onclick="toggleLike()" class="btn-ghost ${isLiked ? 'liked' : ''}" style="border-color:var(--neon-purple); ${isLiked ? 'background:rgba(188,19,254,0.2); color:var(--neon-purple);' : ''}">
                <ion-icon name="heart${isLiked ? '' : '-outline'}"></ion-icon> <span id="likeCount">${count || 0}</span>
            </button>
        </div>

        <h1 style="font-size:2.5rem; margin:10px 0 20px 0; color:white; line-height:1.2;">${b.title}</h1>
        <div style="color:#888; margin-bottom:30px;">By ${b.author_name} • ${new Date(b.created_at).toDateString()}</div>
        
        ${b.image_url ? `<img src="${b.image_url}" style="width:100%; border-radius:15px; margin-bottom:30px; border:1px solid #333;">` : ''}
        
        <div style="font-size:1.2rem; color:#cbd5e1; white-space:pre-wrap; margin-bottom:40px;">${b.content}</div>

        <!-- Comment Section -->
        <div style="border-top:1px solid #333; padding-top:30px;">
            <h3 style="color:var(--neon-blue); margin-bottom:15px;">Comments</h3>
            <div style="display:flex; gap:10px; margin-bottom:20px;">
                <input type="text" id="commentInput" placeholder="Write a comment..." style="margin-bottom:0;">
                <button class="btn-primary" onclick="postComment()" style="width:auto; padding:0 25px;">Post</button>
            </div>
            <div id="commentsList" style="display:flex; flex-direction:column; gap:15px; max-height:400px; overflow-y:auto;">
                Loading comments...
            </div>
        </div>
    `;

    loadComments(id);
}

// 6. LIKES & COMMENTS LOGIC
async function toggleLike() {
    if (!currentUser) return showToast("Login to like!", "error");
    
    const btn = document.getElementById('likeBtn');
    const countSpan = document.getElementById('likeCount');
    let count = parseInt(countSpan.innerText);

    if (btn.classList.contains('liked')) {
        // Unlike
        await window.supabase.from('likes').delete().eq('blog_id', currentPostId).eq('user_id', currentUser.id);
        btn.classList.remove('liked');
        btn.style.background = 'transparent';
        btn.style.color = 'white';
        btn.querySelector('ion-icon').name = "heart-outline";
        countSpan.innerText = Math.max(0, count - 1);
    } else {
        // Like
        await window.supabase.from('likes').insert({ blog_id: currentPostId, user_id: currentUser.id });
        btn.classList.add('liked');
        btn.style.background = 'rgba(188,19,254,0.2)';
        btn.style.color = 'var(--neon-purple)';
        btn.querySelector('ion-icon').name = "heart";
        countSpan.innerText = count + 1;
    }
}

async function loadComments(blogId) {
    const list = document.getElementById('commentsList');
    const { data: comments } = await window.supabase.from('comments').select('*').eq('blog_id', blogId).order('created_at', {ascending: false});

    list.innerHTML = "";
    if(!comments || comments.length === 0) {
        list.innerHTML = "<p style='color:#555;'>No comments yet.</p>";
        return;
    }

    comments.forEach(c => {
        list.innerHTML += `
            <div style="background:#111; padding:15px; border-radius:12px; border:1px solid #222;">
                <div style="display:flex; justify-content:space-between; margin-bottom:5px; font-size:0.85rem;">
                    <span style="color:var(--neon-blue); font-weight:700;">${c.author_name}</span>
                    <span style="color:#666;">${new Date(c.created_at).toLocaleDateString()}</span>
                </div>
                <div style="color:#eee;">${c.content}</div>
            </div>
        `;
    });
}

async function postComment() {
    if (!currentUser) return showToast("Login to comment!", "error");
    const input = document.getElementById('commentInput');
    const text = input.value.trim();
    if (!text) return;

    const btn = input.nextElementSibling;
    btn.innerText = "...";

    const { error } = await window.supabase.from('comments').insert({
        blog_id: currentPostId,
        user_id: currentUser.id,
        content: text,
        author_name: currentUser.user_metadata.full_name || 'User'
    });

    if (error) {
        showToast("Error posting", "error");
    } else {
        input.value = "";
        loadComments(currentPostId);
        showToast("Comment posted");
    }
    btn.innerText = "Post";
}

// 7. Profile Management (Robust Upload)
async function loadProfile() {
    const hero = document.getElementById('profileHero');
    const { data: p } = await window.supabase.from('profiles').select('*').eq('id', currentUser.id).single();
    const name = p?.full_name || currentUser.user_metadata.full_name;
    const avatar = p?.avatar_url || `https://ui-avatars.com/api/?name=${name}&background=bd00ff&color=fff`;

    hero.innerHTML = `
        <img src="${avatar}" style="width:110px; height:110px; border-radius:50%; object-fit:cover; margin-bottom:15px; border:3px solid var(--neon-blue); box-shadow:0 0 20px rgba(0,243,255,0.3);">
        <h1 style="color:white; font-size:2rem;">${name}</h1>
        <p style="color:var(--text-muted); margin-bottom:20px;">${p?.bio || "No bio data."}</p>
        <button class="btn-ghost" onclick="openProfileModal()">Edit Config</button>
    `;
    const feed = document.getElementById('userBlogFeed');
    feed.innerHTML = "";
    const { data } = await window.supabase.from('blogs').select('*').eq('user_id', currentUser.id).order('created_at', {ascending:false});
    renderList(data, feed);
}

async function saveProfile() {
    const btn = document.querySelector('#profileModal .btn-primary');
    const name = document.getElementById('pName').value;
    const bio = document.getElementById('pBio').value;
    const file = document.getElementById('pAvatar').files[0];

    btn.innerText = "Saving...";
    btn.disabled = true;

    try {
        let avatarUrl = null;
        if (file) {
            const fileExt = file.name.split('.').pop();
            const fileName = `avatar_${currentUser.id}_${Date.now()}.${fileExt}`;
            
            const { error: uploadError } = await window.supabase.storage.from('blog-images').upload(fileName, file);
            if(uploadError) throw uploadError;

            const { data } = window.supabase.storage.from('blog-images').getPublicUrl(fileName);
            avatarUrl = data.publicUrl;
        }

        const updates = { 
            id: currentUser.id, 
            full_name: name, 
            bio: bio,
            updated_at: new Date()
        };
        if(avatarUrl) updates.avatar_url = avatarUrl;

        const { error } = await window.supabase.from('profiles').upsert(updates);
        if(error) throw error;

        closeProfileModal();
        loadProfile();
        showToast("Identity Updated Successfully!");

    } catch (e) {
        showToast("Error: " + e.message, "error");
    } finally {
        btn.innerText = "Save Changes";
        btn.disabled = false;
    }
}

// 8. Helpers
function closeBlogModal() {
    document.getElementById('blogModal').style.display='none';
    document.getElementById('editBlogId').value = "";
    document.getElementById('postTitle').value = "";
    document.getElementById('postCategory').value = "";
    document.getElementById('postContent').value = "";
    document.getElementById('postImage').value = "";
    document.getElementById('saveBtn').innerText = "Publish";
}
function handleWriteClick() { currentUser ? document.getElementById('blogModal').style.display='flex' : (showToast("Login required", "error"), setTimeout(()=>location.href='login.html',1000)); }
function handleSearch() { const q = document.getElementById('searchInput').value.toLowerCase(); renderList(allBlogsCache.filter(b => b.title.toLowerCase().includes(q)), document.getElementById('blogFeed')); }
function showToast(msg, type='success') { const box = document.getElementById('toastBox'); const t = document.createElement('div'); t.className = 'toast'; t.style.borderLeftColor = type==='error'?'#ef4444':'var(--neon-blue)'; t.innerHTML = `<span>${msg}</span>`; box.appendChild(t); setTimeout(()=>t.remove(), 3000); }
function closeProfileModal(){document.getElementById('profileModal').style.display='none'}
function openProfileModal(){document.getElementById('profileModal').style.display='flex'}
function closeView(){document.getElementById('viewModal').style.display='none'}
async function deletePost(id){if(confirm("Delete?")){await window.supabase.from('blogs').delete().eq('id',id); if(document.body.classList.contains('profile-mode')) loadProfile(); else fetchBlogs('All');}}
async function handleLogout() { await window.supabase.auth.signOut(); window.location.reload(); }

document.addEventListener('DOMContentLoaded', initApp);