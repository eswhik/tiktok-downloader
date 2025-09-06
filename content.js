const apiBase = "https://api.eswhik.com/tiktok/?url=";

function createModal() {
    if (document.getElementById("tiktok-downloader-modal")) return;

    const modal = document.createElement("div");
    modal.id = "tiktok-downloader-modal";
    modal.innerHTML = `
        <button class="close-btn" onclick="closeModal()">×</button>
        <div class="td-header">TikTok Downloader</div>
        <div class="td-body">
            <p>Cargando datos...</p>
        </div>
    `;
    document.body.appendChild(modal);
    
    makeDraggable(modal);
}

function makeDraggable(element) {
    let isDragging = false;
    let currentX;
    let currentY;
    let initialX;
    let initialY;
    let xOffset = 0;
    let yOffset = 0;

    element.addEventListener('mousedown', dragStart);
    document.addEventListener('mousemove', drag);
    document.addEventListener('mouseup', dragEnd);

    function dragStart(e) {
        if (e.target.classList.contains('close-btn') || e.target.classList.contains('td-download')) {
            return;
        }
        
        initialX = e.clientX - xOffset;
        initialY = e.clientY - yOffset;

        if (e.target === element || element.contains(e.target)) {
            isDragging = true;
        }
    }

    function drag(e) {
        if (isDragging) {
            e.preventDefault();
            currentX = e.clientX - initialX;
            currentY = e.clientY - initialY;

            xOffset = currentX;
            yOffset = currentY;

            element.style.transform = `translate(${currentX}px, ${currentY}px)`;
        }
    }

    function dragEnd(e) {
        initialX = currentX;
        initialY = currentY;
        isDragging = false;
    }
}

function closeModal() {
    const modal = document.getElementById("tiktok-downloader-modal");
    if (modal) {
        modal.remove();
    }
}

async function fetchVideoData(url) {
    try {
        const res = await fetch(apiBase + encodeURIComponent(url));
        if (!res.ok) {
            throw new Error(`HTTP error! status: ${res.status}`);
        }
        const data = await res.json();
        return data;
    } catch (error) {
        console.error('Error fetching video data:', error);
        return null;
    }
}

function updateModal(data) {
    const modalBody = document.querySelector("#tiktok-downloader-modal .td-body");
    
    if (!data || data.code !== 0 || !data.data) {
        modalBody.innerHTML = '<div class="error">No se pudo obtener el video. Verifica que la URL sea válida.</div>';
        return;
    }

    const videoData = data.data;
    const videoUrl = videoData.play;
    const coverUrl = videoData.cover;
    const title = videoData.title || 'Sin título';
    const author = videoData.author?.nickname || 'Autor desconocido';
    const playCount = videoData.play_count ? formatNumber(videoData.play_count) : '0';
    const likeCount = videoData.digg_count ? formatNumber(videoData.digg_count) : '0';
    const duration = videoData.duration ? formatDuration(videoData.duration) : '0s';

    modalBody.innerHTML = `
        <div class="video-info">
            <img src="${coverUrl}" class="video-thumbnail" alt="Video thumbnail">
            <div class="video-details">
                <p class="video-title">${title}</p>
                <p class="video-author">@${author}</p>
                <p class="video-stats">${playCount} vistas • ${likeCount} me gusta • ${duration}</p>
            </div>
        </div>
        <div class="download-buttons">
            <a href="${videoUrl}" download="${title.replace(/[^a-zA-Z0-9]/g, '_')}.mp4" class="td-download">
                Descargar Video
            </a>
            <a href="${videoData.wmplay || videoUrl}" download="${title.replace(/[^a-zA-Z0-9]/g, '_')}_watermark.mp4" class="td-download watermark">
                Con Marca de Agua
            </a>
        </div>
    `;
}

function formatNumber(num) {
    if (num >= 1000000) {
        return (num / 1000000).toFixed(1) + 'M';
    } else if (num >= 1000) {
        return (num / 1000).toFixed(1) + 'K';
    }
    return num.toString();
}

function formatDuration(seconds) {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return mins > 0 ? `${mins}:${secs.toString().padStart(2, '0')}` : `${secs}s`;
}

let lastUrl = "";
let lastVideoId = "";

function extractVideoDataFromDOM() {
    const videoElements = document.querySelectorAll('video[src^="blob:"]');
    if (videoElements.length === 0) return null;

    let bestVideo = null;
    let bestScore = -1;

    videoElements.forEach(video => {
        const rect = video.getBoundingClientRect();
        const viewportHeight = window.innerHeight;
        const viewportCenter = viewportHeight / 2;
        const videoCenter = rect.top + rect.height / 2;
        const distanceFromCenter = Math.abs(videoCenter - viewportCenter);
        const visibilityScore = Math.max(0, 1 - (distanceFromCenter / viewportHeight));
        
        if (visibilityScore > bestScore && rect.top < viewportHeight && rect.bottom > 0) {
            bestScore = visibilityScore;
            bestVideo = video;
        }
    });

    if (!bestVideo) return null;

    const videoContainer = bestVideo.closest('[id^="xgwrapper-"]');
    if (!videoContainer) return null;

    const videoId = videoContainer.id.replace('xgwrapper-0-', '');
    if (!videoId) return null;

    const article = videoContainer.closest('article');
    if (!article) return null;

    const authorElement = article.querySelector('[data-e2e="video-author-uniqueid"]');
    if (!authorElement) return null;

    const username = authorElement.textContent.trim();
    if (!username) return null;

    return {
        username: username,
        videoId: videoId
    };
}

function buildTikTokUrl(username, videoId) {
    return `https://www.tiktok.com/@${username}/video/${videoId}?is_from_webapp=1&sender_device=pc`;
}

async function checkUrlChange() {
    const currentUrl = window.location.href;
    
    if (currentUrl !== lastUrl && currentUrl.includes("/video/")) {
        lastUrl = currentUrl;
        createModal();
        document.querySelector("#tiktok-downloader-modal .td-body").innerHTML = '<div class="loading">Cargando datos del video...</div>';
        
        try {
            const data = await fetchVideoData(currentUrl);
            updateModal(data);
        } catch (error) {
            console.error('Error processing video:', error);
            document.querySelector("#tiktok-downloader-modal .td-body").innerHTML = '<div class="error">Error al cargar el video. Intenta recargar la página.</div>';
        }
    }

    else if (currentUrl.includes("tiktok.com") && !currentUrl.includes("/video/")) {
        const videoData = extractVideoDataFromDOM();
        if (videoData && videoData.videoId !== lastVideoId) {
            lastVideoId = videoData.videoId;
            const fullUrl = buildTikTokUrl(videoData.username, videoData.videoId);
            
            createModal();
            document.querySelector("#tiktok-downloader-modal .td-body").innerHTML = '<div class="loading">Cargando datos del video...</div>';
            
            try {
                const data = await fetchVideoData(fullUrl);
                updateModal(data);
            } catch (error) {
                console.error('Error processing video:', error);
                document.querySelector("#tiktok-downloader-modal .td-body").innerHTML = '<div class="error">Error al cargar el video.</div>';
            }
        }
    }
}

async function forceDownload(url, filename) {
    try {
        showDownloadProgress();
        
        const response = await fetch(url, {
            method: 'GET',
            mode: 'cors',
            credentials: 'omit'
        });
        
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        const blob = await response.blob();
        
        const blobUrl = URL.createObjectURL(blob);
        
        const link = document.createElement('a');
        link.href = blobUrl;
        link.download = filename;
        link.style.display = 'none';
        
        document.body.appendChild(link);
        link.click();
        
        document.body.removeChild(link);
        URL.revokeObjectURL(blobUrl);
        
        hideDownloadProgress();
        
    } catch (error) {
        console.error('Error en la descarga:', error);
        hideDownloadProgress();
        
        const link = document.createElement('a');
        link.href = url;
        link.download = filename;
        link.target = '_blank';
        link.style.display = 'none';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    }
}

function showDownloadProgress() {
    const overlay = document.createElement('div');
    overlay.id = 'download-progress';
    overlay.style.cssText = `
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background: rgba(0, 0, 0, 0.8);
        display: flex;
        align-items: center;
        justify-content: center;
        z-index: 1000000;
        color: white;
        font-family: Arial, sans-serif;
    `;
    overlay.innerHTML = `
        <div style="text-align: center;">
            <div style="font-size: 18px; margin-bottom: 20px;">Descargando video...</div>
            <div style="width: 200px; height: 4px; background: #333; border-radius: 2px; overflow: hidden;">
                <div style="width: 100%; height: 100%; background: #e60023; animation: progress 2s ease-in-out infinite;"></div>
            </div>
        </div>
        <style>
            @keyframes progress {
                0% { transform: translateX(-100%); }
                50% { transform: translateX(0%); }
                100% { transform: translateX(100%); }
            }
        </style>
    `;
    document.body.appendChild(overlay);
}

function hideDownloadProgress() {
    const overlay = document.getElementById('download-progress');
    if (overlay) {
        overlay.remove();
    }
}

document.addEventListener('click', function(e) {
    if (e.target.classList.contains('td-download')) {
        e.preventDefault();
        e.stopPropagation();
        
        const url = e.target.href;
        const filename = e.target.download;
        
        const originalText = e.target.textContent;
        e.target.textContent = 'Descargando...';
        e.target.style.opacity = '0.7';
        e.target.style.pointerEvents = 'none';
        
        forceDownload(url, filename).then(() => {
            e.target.textContent = originalText;
            e.target.style.opacity = '1';
            e.target.style.pointerEvents = 'auto';
        }).catch(() => {
            e.target.textContent = originalText;
            e.target.style.opacity = '1';
            e.target.style.pointerEvents = 'auto';
        });
    }
});

setInterval(checkUrlChange, 1500);

let scrollTimeout;
window.addEventListener('scroll', function() {
    if (window.location.href.includes("tiktok.com") && !window.location.href.includes("/video/")) {
        clearTimeout(scrollTimeout);
        scrollTimeout = setTimeout(() => {
            const videoData = extractVideoDataFromDOM();
            if (videoData && videoData.videoId !== lastVideoId) {
                lastVideoId = videoData.videoId;
                const fullUrl = buildTikTokUrl(videoData.username, videoData.videoId);
                
                createModal();
                document.querySelector("#tiktok-downloader-modal .td-body").innerHTML = '<div class="loading">Cargando datos del video...</div>';
                
                fetchVideoData(fullUrl).then(data => {
                    updateModal(data);
                }).catch(error => {
                    console.error('Error processing video:', error);
                    document.querySelector("#tiktok-downloader-modal .td-body").innerHTML = '<div class="error">Error al cargar el video.</div>';
                });
            }
        }, 500);
    }
});
