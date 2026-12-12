/* ==============================
   1. Referensi elemen dan konfigurasi
   ============================== */
const STORAGE_KEY = "dompetAjaibTransactions";

const form = document.getElementById("transactionForm");
const descriptionInput = document.getElementById("description");
const amountInput = document.getElementById("amount");
const typeInput = document.getElementById("type");
const dateInput = document.getElementById("date");
const transactionList = document.getElementById("transactionList");
const emptyState = document.getElementById("emptyState");
const formMessage = document.getElementById("formMessage");

const totalIncomeElement = document.getElementById("totalIncome");
const totalExpenseElement = document.getElementById("totalExpense");
const totalBalanceElement = document.getElementById("totalBalance");
const transactionCountElement = document.getElementById("transactionCount");

/* ==============================
   2. Data transaksi dan format tampilan
   ============================== */
// Data dibaca dari localStorage; jika belum ada atau rusak, gunakan array kosong.
let transactions = loadTransactions();

// Format angka menjadi mata uang Rupiah.
const rupiahFormatter = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0
});

// Format tanggal agar mudah dibaca pengguna.
const dateFormatter = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "short",
  year: "numeric"
});

function formatRupiah(amount) {
  return rupiahFormatter.format(amount);
}

function formatDate(dateString) {
  // Tambahkan waktu lokal agar tanggal tidak bergeser karena perbedaan zona waktu.
  const [year, month, day] = dateString.split("-").map(Number);
  return dateFormatter.format(new Date(year, month - 1, day));
}

function getLocalDateString(date = new Date()) {
  // Menghasilkan YYYY-MM-DD berdasarkan tanggal lokal perangkat.
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/* ==============================
   3. Penyimpanan dan validasi data
   ============================== */
function loadTransactions() {
  try {
    const savedData = localStorage.getItem(STORAGE_KEY);
    if (!savedData) return [];

    const parsedData = JSON.parse(savedData);
    if (!Array.isArray(parsedData)) return [];

    // Saring data agar hanya transaksi dengan struktur yang benar yang digunakan.
    return parsedData.filter((item) =>
      item &&
      typeof item.id === "string" &&
      typeof item.description === "string" &&
      Number.isFinite(item.amount) &&
      item.amount > 0 &&
      (item.type === "income" || item.type === "expense") &&
      typeof item.date === "string"
    );
  } catch (error) {
    console.error("Gagal membaca data transaksi:", error);
    return [];
  }
}

function saveTransactions() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(transactions));
    return true;
  } catch (error) {
    console.error("Gagal menyimpan data transaksi:", error);
    showMessage("Data tidak dapat disimpan. Periksa ruang penyimpanan browser.", true);
    return false;
  }
}

/* ==============================
   4. Menghitung dan memperbarui ringkasan
   ============================== */
function updateSummary() {
  const totalIncome = transactions
    .filter((item) => item.type === "income")
    .reduce((total, item) => total + item.amount, 0);

  const totalExpense = transactions
    .filter((item) => item.type === "expense")
    .reduce((total, item) => total + item.amount, 0);

  const balance = totalIncome - totalExpense;

  totalIncomeElement.textContent = formatRupiah(totalIncome);
  totalExpenseElement.textContent = formatRupiah(totalExpense);
  totalBalanceElement.textContent = formatRupiah(balance);
  totalBalanceElement.classList.toggle("negative-balance", balance < 0);

  transactionCountElement.textContent =
    `${transactions.length} transaksi`;
}

/* ==============================
   5. Menampilkan riwayat transaksi
   ============================== */
function renderTransactions() {
  // Urutkan transaksi terbaru lebih dahulu tanpa mengubah urutan data asli.
  const sortedTransactions = [...transactions].sort((a, b) => {
    if (a.date !== b.date) return b.date.localeCompare(a.date);
    return b.id.localeCompare(a.id);
  });

  transactionList.replaceChildren();
  emptyState.hidden = sortedTransactions.length > 0;

  sortedTransactions.forEach((transaction) => {
    const row = document.createElement("tr");

    const descriptionCell = document.createElement("td");
    const name = document.createElement("span");
    name.className = "transaction-name";
    name.textContent = transaction.description;

    const typeBadge = document.createElement("span");
    typeBadge.className = `transaction-type ${
      transaction.type === "income" ? "type-income" : "type-expense"
    }`;
    typeBadge.textContent =
      transaction.type === "income" ? "Pemasukan" : "Pengeluaran";

    descriptionCell.append(name, typeBadge);

    const dateCell = document.createElement("td");
    dateCell.className = "transaction-date";
    dateCell.textContent = formatDate(transaction.date);

    const amountCell = document.createElement("td");
    amountCell.className = `transaction-amount ${
      transaction.type === "income" ? "amount-income" : "amount-expense"
    }`;
    const sign = transaction.type === "income" ? "+" : "−";
    amountCell.textContent = `${sign} ${formatRupiah(transaction.amount)}`;

    const actionCell = document.createElement("td");
    const deleteButton = document.createElement("button");
    deleteButton.type = "button";
    deleteButton.className = "delete-button";
    deleteButton.textContent = "Hapus";
    deleteButton.setAttribute("aria-label", `Hapus transaksi ${transaction.description}`);
    deleteButton.addEventListener("click", () => deleteTransaction(transaction.id));
    actionCell.appendChild(deleteButton);

    row.append(descriptionCell, dateCell, amountCell, actionCell);
    transactionList.appendChild(row);
  });

  updateSummary();
}

/* ==============================
   6. Pesan status formulir
   ============================== */
function showMessage(message, isError = false) {
  formMessage.textContent = message;
  formMessage.style.color = isError ? "#c24141" : "";
}

/* ==============================
   7. Menambahkan transaksi baru
   ============================== */
form.addEventListener("submit", (event) => {
  event.preventDefault();

  const description = descriptionInput.value.trim();
  const amount = Number(amountInput.value);
  const type = typeInput.value;
  const date = dateInput.value;

  // Validasi input sebelum transaksi dimasukkan ke daftar.
  if (!description) {
    showMessage("Keterangan transaksi wajib diisi.", true);
    descriptionInput.focus();
    return;
  }

  if (!Number.isSafeInteger(amount) || amount <= 0) {
    showMessage("Nominal harus berupa angka bulat lebih dari 0.", true);
    amountInput.focus();
    return;
  }

  if (type !== "income" && type !== "expense") {
    showMessage("Pilih jenis transaksi yang valid.", true);
    typeInput.focus();
    return;
  }

  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    showMessage("Tanggal transaksi belum valid.", true);
    dateInput.focus();
    return;
  }

  const newTransaction = {
    id: createTransactionId(),
    description,
    amount,
    type,
    date
  };

  transactions.push(newTransaction);

  if (!saveTransactions()) {
    // Batalkan perubahan di memori jika penyimpanan browser gagal.
    transactions = transactions.filter((item) => item.id !== newTransaction.id);
    renderTransactions();
    return;
  }

  renderTransactions();
  form.reset();
  dateInput.value = getLocalDateString();
  typeInput.value = "income";
  showMessage("Transaksi berhasil disimpan.");
  descriptionInput.focus();
});

/* ==============================
   8. Menghapus transaksi
   ============================== */
function deleteTransaction(id) {
  const transaction = transactions.find((item) => item.id === id);
  if (!transaction) return;

  const confirmed = window.confirm(
    `Hapus transaksi "${transaction.description}"?`
  );
  if (!confirmed) return;

  const previousTransactions = transactions;
  transactions = transactions.filter((item) => item.id !== id);

  if (!saveTransactions()) {
    transactions = previousTransactions;
    renderTransactions();
    return;
  }

  renderTransactions();
  showMessage("Transaksi berhasil dihapus.");
}

/* ==============================
   9. Membuat ID transaksi yang unik
   ============================== */
function createTransactionId() {
  // Gunakan UUID jika tersedia; fallback tetap unik untuk kebutuhan aplikasi sederhana.
  if (window.crypto && typeof window.crypto.randomUUID === "function") {
    return window.crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

/* ==============================
   10. Inisialisasi halaman
   ============================== */
function initializeApp() {
  const today = new Date();
  dateInput.value = getLocalDateString(today);
  document.getElementById("todayLabel").textContent =
    new Intl.DateTimeFormat("id-ID", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric"
    }).format(today);

  document.getElementById("currentYear").textContent = today.getFullYear();

  renderTransactions();
}

// Jalankan inisialisasi setelah file JavaScript dimuat.
initializeApp();
