// ============================================================
// Dán link Web App MỚI (sau khi deploy lại) vào đây
// ============================================================
const API_URL = "https://script.google.com/macros/s/AKfycbxp3x5CU0DYHWke_gjFuhuNHrPU20roYUggHk0-LOSgkUDUJY1Bbh_qA3fttKJPo2Ix/exec"; 

// --- 1. QUẢN LÝ THUỐC (Code cũ giữ nguyên, sửa nhẹ phần render) ---
async function fetchMedicines() {
    // ... (Code cũ của bạn, nhưng lưu ý: bây giờ server trả về Key là tên cột trong Sheet)
    // Ví dụ: item.MedicineName thay vì item.name (tùy vào tên cột thật trong sheet)
    // Để code gọn, mình tập trung vào phần Patient mới bên dưới
    callApiAndRender('Medicine', 'medicine-data', renderMedicineRow);
}

// --- 2. QUẢN LÝ BỆNH NHÂN (MỚI) ---
async function fetchPatients() {
    callApiAndRender('Patients', 'patient-data', renderPatientRow);
}

// --- HÀM GỌI API CHUNG (Refactor cho gọn) ---
async function callApiAndRender(sheetName, elementId, renderRowCallback) {
    const tableBody = document.getElementById(elementId);
    const loader = document.getElementById('loader');
    
    // Action name quy định: getMedicineList hoặc getPatientList
    const actionName = sheetName === 'Medicine' ? 'getMedicineList' : 'getPatientList';

    if(loader) loader.style.display = 'flex';
    if(tableBody) tableBody.innerHTML = '';

    try {
        const response = await fetch(`${API_URL}?action=${actionName}`);
        const json = await response.json();

        if(loader) loader.style.display = 'none';

        if (json.status === 'success') {
            if (json.data.length === 0) {
                tableBody.innerHTML = '<tr><td colspan="10" class="text-center">Chưa có dữ liệu</td></tr>';
                return;
            }
            
            let html = '';
            // JSON trả về Object với Key là Tên Cột trong Sheet
            json.data.forEach(item => {
                html += renderRowCallback(item);
            });
            tableBody.innerHTML = html;
        } else {
            alert('Lỗi: ' + json.message);
        }
    } catch (error) {
        console.error(error);
        if(loader) loader.style.display = 'none';
        alert('Lỗi kết nối API');
    }
}

// Hàm tạo HTML cho 1 dòng Bệnh nhân
// Key của item chính là tên cột trong Google Sheet: STT, PatientID, Name, ICD...
function renderPatientRow(item) {
    // Format ngày tháng
    let dateStr = formatDate(item.DayStart);
    
    // Xử lý giới tính để hiển thị icon/màu sắc
    let genderDisplay = item.Gender === 'Nam' ? 
        '<span class="badge bg-info text-dark"><i class="fas fa-mars"></i> Nam</span>' : 
        '<span class="badge bg-danger bg-opacity-75"><i class="fas fa-venus"></i> Nữ</span>';

    return `
        <tr>
            <td>${item.STT || ''}</td>
            <td class="fw-bold text-primary">${item.PatientID}</td>
            <td class="fw-bold">${item.Name}</td>
            <td><span class="badge bg-secondary">${item.ICD}</span></td>
            <td>${item.Age}</td>
            <td>${genderDisplay}</td>
            <td>${dateStr}</td>
            <td>
                <button class="btn btn-sm btn-outline-primary"><i class="fas fa-edit"></i></button>
            </td>
        </tr>
    `;
}

// Hàm render thuốc (Cập nhật lại theo key tên cột)
function renderMedicineRow(item) {
    return `
        <tr>
            <td class="fw-bold text-secondary">${item.ID}</td>
            <td class="fw-bold text-primary">${item.MedicineName}</td>
            <td>${item.ActiveIngredient}</td>
            <td><small>${item.PackingSpecifications}</small></td>
            <td>${item.Use}</td>
            <td class="text-muted small">${item.Note}</td>
        </tr>
    `;
}

// Hàm tiện ích: Format ngày từ ISO string sang DD/MM/YYYY
function formatDate(isoString) {
    if (!isoString) return '';
    const date = new Date(isoString);
    if (isNaN(date.getTime())) return isoString; // Nếu không phải ngày thì trả về nguyên gốc
    return date.toLocaleDateString('vi-VN');
}

// Hàm search chung cho cả 2 trang
function filterTable(tableId) {
    const input = document.getElementById('searchInput');
    const filter = input.value.toUpperCase();
    const table = document.getElementById(tableId);
    const tr = table.getElementsByTagName('tr');

    for (let i = 1; i < tr.length; i++) {
        // Tìm trong toàn bộ nội dung dòng
        let txtValue = tr[i].innerText; 
        if (txtValue.toUpperCase().indexOf(filter) > -1) {
            tr[i].style.display = "";
        } else {
            tr[i].style.display = "none";
        }
    }
}

// --- LOGIC THÊM MỚI BỆNH NHÂN ---

async function submitPatient() {
    const form = document.getElementById('addPatientForm');
    
    // 1. Kiểm tra dữ liệu đơn giản (HTML5 validation)
    if (!form.checkValidity()) {
        form.reportValidity();
        return;
    }

    // 2. Thu thập dữ liệu từ Form
    // Lưu ý: Key của object này PHẢI KHỚP với tên cột trong Google Sheet
    const formData = {
        PatientID: form.elements['PatientID'].value,
        Name: form.elements['Name'].value,
        Age: form.elements['Age'].value,
        Gender: form.elements['Gender'].value,
        ICD: form.elements['ICD'].value,
        DayStart: form.elements['DayStart'].value
        // STT sẽ được Code.gs tự sinh
    };

    // Hiển thị loading và khóa nút bấm
    const btnSave = document.querySelector('#addPatientModal .btn-primary');
    const originalText = btnSave.innerHTML;
    btnSave.innerHTML = '<span class="spinner-border spinner-border-sm"></span> Đang lưu...';
    btnSave.disabled = true;

    try {
        // 3. Gửi Request POST (Dùng text/plain để tránh lỗi CORS preflight của Google)
        const response = await fetch(API_URL, {
            method: 'POST',
            mode: 'no-cors', // Quan trọng: Google Apps Script POST trả về redirect, cần mode này để không lỗi
            headers: {
                'Content-Type': 'text/plain;charset=utf-8',
            },
            body: JSON.stringify({
                action: 'addPatient',
                data: formData
            })
        });

        // 4. Xử lý sau khi gửi
        // Lưu ý: Với mode 'no-cors', ta không đọc được JSON trả về chính xác 100% trong một số trường hợp,
        // nhưng ta có thể giả định thành công nếu không văng lỗi catch.
        
        // Đóng modal
        const modalEl = document.getElementById('addPatientModal');
        const modal = bootstrap.Modal.getInstance(modalEl);
        modal.hide();
        
        // Reset form
        form.reset();
        
        alert('Đã gửi yêu cầu thêm mới! Dữ liệu sẽ cập nhật sau vài giây.');
        
        // Tải lại bảng dữ liệu
        fetchPatients();

    } catch (error) {
        console.error('Error:', error);
        alert('Có lỗi xảy ra: ' + error.message);
    } finally {
        // Mở lại nút bấm
        btnSave.innerHTML = originalText;
        btnSave.disabled = false;
    }
}