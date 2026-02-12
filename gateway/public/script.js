const API_BASE = '/api';
let userBalance = 50000;
let currentLotId = null;
let currentPrice = 0;
let timerInterval = null;


function showDepositView() {
    document.getElementById('catalog-view').classList.add('hidden');
    document.getElementById('lot-view').classList.add('hidden');
    document.getElementById('deposit-view').classList.remove('hidden');
    
    // Сброс полей формы при открытии
    document.querySelector('.payment-form').reset();
}

function showCatalog() {
    document.getElementById('catalog-view').classList.remove('hidden');
    document.getElementById('lot-view').classList.add('hidden');
    document.getElementById('deposit-view').classList.add('hidden');
    if (timerInterval) clearInterval(timerInterval);
    loadCatalog();
}

async function showLot(id) {
    document.getElementById('catalog-view').classList.add('hidden');
    document.getElementById('lot-view').classList.remove('hidden');
    currentLotId = id;
    await loadLotDetails(id);
}

// ЗАГРУЗКА ДАННЫХ

async function loadCatalog() {
    const container = document.getElementById('lots-grid');
    container.innerHTML = '<p>Загрузка лотов...</p>';
    
    try {
        const res = await fetch(`${API_BASE}/auction/lots`);
        const lots = await res.json();
        
        container.innerHTML = '';
        lots.forEach(lot => {
            const div = document.createElement('div');
            div.className = 'card';
            div.onclick = () => showLot(lot.id);
            div.innerHTML = `
                <img src="${lot.image}" alt="${lot.title}">
                <div class="card-content">
                    <div class="card-title">${lot.title}</div>
                    <div class="card-price">$${lot.price.toLocaleString()}</div>
                </div>
            `;
            container.appendChild(div);
        });
    } catch (e) {
        console.error(e);
        showToast("Ошибка сервера");
    }
}

async function loadLotDetails(id) {
    try {
        const res = await fetch(`${API_BASE}/auction/lots/${id}`);
        const lot = await res.json();
        
        // Заполняем инфо
        document.getElementById('lot-title').innerText = lot.title;
        document.getElementById('lot-desc').innerText = lot.description;
        document.getElementById('lot-damage').innerText = lot.damage;
        document.getElementById('lot-price').innerText = lot.price.toLocaleString();
        currentPrice = lot.price;

        // Галерея
        const mainImg = document.getElementById('main-image');
        const thumbContainer = document.getElementById('thumbnails');
        
        mainImg.src = lot.images[0];
        thumbContainer.innerHTML = '';
        
        lot.images.forEach((imgSrc, index) => {
            const img = document.createElement('img');
            img.src = imgSrc;
            if (index === 0) img.classList.add('active');
            img.onclick = () => {
                mainImg.src = imgSrc;
                document.querySelectorAll('.thumbnails img').forEach(i => i.classList.remove('active'));
                img.classList.add('active');
            };
            thumbContainer.appendChild(img);
        });

        // История ставок
        renderHistory(lot.bids);

        // Таймер
        startTimer(lot.endTime);

    } catch (e) {
        console.error(e);
        showToast("Ошибка загрузки лота");
    }
}

function renderHistory(bids) {
    const list = document.getElementById('history-list');
    list.innerHTML = '';
    if (bids.length === 0) {
        list.innerHTML = '<li style="justify-content:center; color:#555">Ставок пока нет</li>';
        return;
    }
    bids.forEach(bid => {
        const li = document.createElement('li');
        li.innerHTML = `
            <span class="user">${bid.user}</span>
            <span class="amount">$${bid.amount.toLocaleString()}</span>
            <span class="time">${bid.time}</span>
        `;
        list.appendChild(li);
    });
}

// ДЕЙСТВИЯ

async function placeBid() {
    const newAmount = currentPrice + 500;
    
    if (userBalance < newAmount) {
        showToast("Недостаточно средств!", true);
        return;
    }

    try {
        const res = await fetch(`${API_BASE}/auction/bid`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ 
                lotId: currentLotId, 
                amount: newAmount,
                user: "AlexDriver" 
            })
        });
        const result = await res.json();

        if (result.success) {
            currentPrice = result.lot.price;
            document.getElementById('lot-price').innerText = currentPrice.toLocaleString();
            renderHistory(result.lot.bids);
            
            // Списываем условно
            userBalance -= 500; // или полную сумму, зависит от логики
            document.getElementById('balance').innerText = userBalance;
            
            showToast(`Ставка принята! Лидер: Вы`);
            
            // Уведомление на сервер
            fetch(`${API_BASE}/notify/send`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ user: "AlexDriver", message: `Ставка на лот #${currentLotId} принята` })
            });
        }
    } catch (e) {
        showToast("Ошибка соединения");
    }
}

async function depositMoney() {
    try {
        showToast("Банк обрабатывает транзакцию...");
        const res = await fetch(`${API_BASE}/bank/pay`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ user: "AlexDriver", amount: 10000 })
        });
        const data = await res.json();
        if (data.status === "Paid") {
            userBalance += 10000;
            document.getElementById('balance').innerText = userBalance;
            showToast("Баланс пополнен на $10,000");
        }
    } catch (e) {
        showToast("Ошибка банка", true);
    }
}

// УТИЛИТЫ

function startTimer(endTime) {
    if (timerInterval) clearInterval(timerInterval);
    
    const update = () => {
        const now = Date.now();
        const diff = endTime - now;
        
        if (diff <= 0) {
            document.getElementById('timer').innerText = "00:00:00";
            document.getElementById('timer').style.color = "red";
            clearInterval(timerInterval);
            return;
        }
        
        const h = Math.floor(diff / (1000 * 60 * 60));
        const m = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
        const s = Math.floor((diff % (1000 * 60)) / 1000);
        
        document.getElementById('timer').innerText = 
            `${h.toString().padStart(2,'0')}:${m.toString().padStart(2,'0')}:${s.toString().padStart(2,'0')}`;
    };
    
    update();
    timerInterval = setInterval(update, 1000);
}

function showToast(msg, error = false) {
    const t = document.getElementById("toast");
    t.innerText = msg;
    t.style.backgroundColor = error ? "#c0392b" : "#333";
    t.className = "show";
    setTimeout(() => t.className = t.className.replace("show", ""), 3000);
}

// Инициализация
loadCatalog();

async function processDeposit(event) {
    event.preventDefault(); // Чтобы страница не перезагружалась
    
    const amountInput = document.getElementById('deposit-amount');
    const amount = parseInt(amountInput.value);
    
    if (!amount || amount <= 0) {
        showToast("Введите корректную сумму", true);
        return;
    }

    const btn = document.querySelector('.btn-pay');
    const originalText = btn.innerHTML;
    
    // Визуальный эффект загрузки
    btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Обработка...';
    btn.disabled = true;

    try {
        // Отправляем запрос на наш сервис Банка (Payment Service)
        const res = await fetch(`${API_BASE}/bank/pay`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ 
                user: "AlexDriver", 
                amount: amount 
            })
        });

        const data = await res.json();

        if (data.status === "Paid") {
            userBalance += amount;
            document.getElementById('balance').innerText = userBalance;
            
            showToast(`Успешно! Зачислено $${amount}`);
            
            // Ждем 1.5 секунды и возвращаем пользователя в каталог
            setTimeout(() => {
                showCatalog();
            }, 1500);
        } else {
            showToast("Ошибка транзакции", true);
        }

    } catch (e) {
        console.error(e);
        showToast("Ошибка связи с банком", true);
    } finally {
        // Возвращаем кнопку в исходное состояние
        btn.innerHTML = originalText;
        btn.disabled = false;
    }
}
