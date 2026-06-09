lucide.createIcons();

function escapeHtml(value) {
    return String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

function displayValue(value) {
    const text = String(value ?? '').trim();
    return text ? escapeHtml(text) : '<em>N/A</em>';
}

// Elements
const expText = document.getElementById('expected-text');
const expDrop = document.getElementById('expected-drop-zone');
const expFile = document.getElementById('expected-file');
const expPreview = document.getElementById('expected-preview');

const lblDrop = document.getElementById('label-drop-zone');
const lblFile = document.getElementById('label-file');
const lblPreviewImg = document.getElementById('label-preview-img');

const analyzeBtn = document.getElementById('analyze-btn');
const resultsModal = document.getElementById('results-modal');
const closeModalBtn = document.getElementById('close-modal-btn');
const modalBackdrop = document.getElementById('modal-backdrop');
const overallStatus = document.getElementById('overall-status');
const tableBody = document.getElementById('table-body');
const timerDisplay = document.getElementById('timer-display');

// Close modal handlers
function closeModal() {
    resultsModal.classList.add('hidden');
}
if (closeModalBtn) closeModalBtn.addEventListener('click', closeModal);
if (modalBackdrop) modalBackdrop.addEventListener('click', closeModal);

// State
let expectedImage = null;
let labelImage = null;
let timerInterval;

// Helper for Dropzones
function setupDropzone(dropzone, inputElement, onFile) {
    dropzone.addEventListener('click', () => inputElement.click());
    ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(evt => dropzone.addEventListener(evt, e => { e.preventDefault(); e.stopPropagation(); }));
    ['dragenter', 'dragover'].forEach(evt => dropzone.addEventListener(evt, () => dropzone.classList.add('dragover')));
    ['dragleave', 'drop'].forEach(evt => dropzone.addEventListener(evt, () => dropzone.classList.remove('dragover')));
    
    dropzone.addEventListener('drop', e => {
        const file = e.dataTransfer.files[0];
        if(file) onFile(file);
    });
    inputElement.addEventListener('change', e => {
        const file = e.target.files[0];
        if(file) onFile(file);
    });
}

// Check Button // App Initialization
updateButtonState();

// --- TABS LOGIC ---
const tabIndiv = document.getElementById('tab-individual');
const tabBatch = document.getElementById('tab-batch');
const viewIndiv = document.getElementById('view-individual');
const viewBatch = document.getElementById('view-batch');

if (tabIndiv && tabBatch) {
    tabIndiv.addEventListener('click', () => {
        tabIndiv.classList.add('active');
        tabBatch.classList.remove('active');
        viewIndiv.classList.add('active');
        viewIndiv.classList.remove('hidden');
        viewBatch.classList.add('hidden');
        viewBatch.classList.remove('active');
    });
    tabBatch.addEventListener('click', () => {
        tabBatch.classList.add('active');
        tabIndiv.classList.remove('active');
        viewBatch.classList.add('active');
        viewBatch.classList.remove('hidden');
        viewIndiv.classList.add('hidden');
        viewIndiv.classList.remove('active');
    });
}

// --- BATCH LOGIC ---
let batchData = [];
let batchImages = [];
let batchImageIdCounter = 0;

const batchCsvInput = document.getElementById('batch-csv-input');
const batchImagesInput = document.getElementById('batch-images-input');
const batchTableBody = document.getElementById('batch-table-body');
const batchImagesList = document.getElementById('batch-images-list');
const batchSubmitBtn = document.getElementById('batch-submit-btn');
const batchAddRowBtn = document.getElementById('batch-add-row-btn');

const batchProgressModal = document.getElementById('batch-progress-modal');
const batchProgressText = document.getElementById('batch-progress-text');
const batchProgressFill = document.getElementById('batch-progress-fill');
const batchResultsModal = document.getElementById('batch-results-modal');
const batchResultsList = document.getElementById('batch-results-list');
const closeBatchModalBtn = document.getElementById('close-batch-modal-btn');
const batchResultsBackdrop = document.getElementById('batch-results-backdrop');

function closeBatchModal() {
    if (batchResultsModal) batchResultsModal.classList.add('hidden');
}
if (closeBatchModalBtn) closeBatchModalBtn.addEventListener('click', closeBatchModal);
if (batchResultsBackdrop) batchResultsBackdrop.addEventListener('click', closeBatchModal);

function parseCSV(text) {
    const lines = text.split('\n').filter(line => line.trim() !== '');
    const data = [];
    for (let i = 1; i < lines.length; i++) { // skip header
        const matches = lines[i].match(/(\\s*"[^"]+"|\s*[^,]+|)(?=,|$)/g);
        if (!matches) continue;
        const row = matches.map(m => m.replace(/^"|"$/g, '').trim());
        if (row.length >= 5) {
            data.push({
                brand_name: row[0],
                class_type: row[1],
                alcohol_content: row[2],
                net_contents: row[3],
                image_filename: row[4]
            });
        }
    }
    return data;
}

if (batchCsvInput) {
    batchCsvInput.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (ev) => {
            batchData = parseCSV(ev.target.result);
            renderBatchTable();
            renderBatchImages();
            checkBatchSubmitState();
        };
        reader.readAsText(file);
    });
}

if (batchImagesInput) {
    batchImagesInput.addEventListener('change', (e) => {
        const files = e.target.files;
        for(let i=0; i<files.length; i++) {
            upsertBatchImage(files[i]);
        }
        renderBatchTable();
        renderBatchImages();
        checkBatchSubmitState();
    });
}

if (batchAddRowBtn) {
    batchAddRowBtn.addEventListener('click', () => {
        batchData.push({
            brand_name: "",
            class_type: "",
            alcohol_content: "",
            net_contents: "",
            image_filename: ""
        });
        renderBatchTable();
        renderBatchImages();
        checkBatchSubmitState();

        const newRow = batchTableBody.querySelector(`tr[data-row-index="${batchData.length - 1}"]`);
        const firstEditable = newRow?.querySelector('.editable-cell');
        if (firstEditable) firstEditable.focus();
    });
}

function upsertBatchImage(file, displayName = file.name) {
    const existing = batchImages.find(img => img.name === displayName);
    const record = {
        id: existing ? existing.id : `batch-img-${++batchImageIdCounter}`,
        name: displayName,
        file,
        url: URL.createObjectURL(file)
    };

    if (existing) {
        existing.file = record.file;
        existing.url = record.url;
    } else {
        batchImages.push(record);
    }
}

function findBatchImage(name) {
    const cleanName = String(name || '').trim();
    return batchImages.find(img => img.name === cleanName);
}

function getImageMatchHtml(filename) {
    const imgRecord = findBatchImage(filename);
    if (!imgRecord) {
        return `<span class="img-match-badge missing"><i data-lucide="x"></i> Missing</span>`;
    }

    return `<img src="${imgRecord.url}" class="batch-thumbnail" title="Matched: ${escapeHtml(imgRecord.name)}" alt="Matched label thumbnail">`;
}

function updateRowMatchPreview(rowEl, rowIndex) {
    const matchCell = rowEl.querySelector('[data-match-cell]');
    if (!matchCell) return;
    matchCell.innerHTML = getImageMatchHtml(batchData[rowIndex].image_filename);
    lucide.createIcons({ root: matchCell });
}

function getImageUsageCount(name) {
    return batchData.filter(row => String(row.image_filename || '').trim() === name).length;
}

function renderBatchTable() {
    if (batchData.length === 0) {
        batchTableBody.innerHTML = '<tr><td colspan="7" class="empty-cell">No data uploaded yet. Load a CSV or use the prefill menu.</td></tr>';
        return;
    }
    
    batchTableBody.innerHTML = '';
    batchData.forEach((row, idx) => {
        const tr = document.createElement('tr');
        tr.setAttribute('data-row-index', idx);
        tr.innerHTML = `
            <td data-match-cell>${getImageMatchHtml(row.image_filename)}</td>
            <td><div class="editable-cell filename-cell" contenteditable="true" data-idx="${idx}" data-field="image_filename">${escapeHtml(row.image_filename)}</div></td>
            <td><div class="editable-cell" contenteditable="true" data-idx="${idx}" data-field="brand_name">${escapeHtml(row.brand_name)}</div></td>
            <td><div class="editable-cell" contenteditable="true" data-idx="${idx}" data-field="class_type">${escapeHtml(row.class_type)}</div></td>
            <td><div class="editable-cell" contenteditable="true" data-idx="${idx}" data-field="alcohol_content">${escapeHtml(row.alcohol_content)}</div></td>
            <td><div class="editable-cell" contenteditable="true" data-idx="${idx}" data-field="net_contents">${escapeHtml(row.net_contents)}</div></td>
            <td>
                <button class="icon-btn row-delete-btn" type="button" data-delete-index="${idx}" title="Delete row" aria-label="Delete row">
                    <i data-lucide="trash-2"></i>
                </button>
            </td>
        `;
        batchTableBody.appendChild(tr);
    });
    
    const cells = batchTableBody.querySelectorAll('.editable-cell');
    cells.forEach(cell => {
        cell.addEventListener('input', (e) => {
            const idx = e.target.getAttribute('data-idx');
            const field = e.target.getAttribute('data-field');
            const value = field === 'image_filename' ? e.target.innerText.trim() : e.target.innerText;
            batchData[idx][field] = value;

            if (field === 'image_filename') {
                updateRowMatchPreview(e.target.closest('tr'), idx);
                renderBatchImages();
            }
        });
    });

    batchTableBody.querySelectorAll('.row-delete-btn').forEach(button => {
        button.addEventListener('click', (e) => {
            const idx = Number(e.currentTarget.getAttribute('data-delete-index'));
            if (Number.isNaN(idx)) return;
            batchData.splice(idx, 1);
            renderBatchTable();
            renderBatchImages();
            checkBatchSubmitState();
        });
    });
    lucide.createIcons();
}

function renderBatchImages() {
    if (!batchImagesList) return;

    if (batchImages.length === 0) {
        batchImagesList.innerHTML = '<div class="empty-images">No images uploaded yet.</div>';
        return;
    }

    batchImagesList.innerHTML = batchImages.map((img) => {
        const usageCount = getImageUsageCount(img.name);
        const usageClass = usageCount > 0 ? 'matched' : 'unused';
        const usageText = usageCount === 1 ? 'Used by 1 row' : usageCount > 1 ? `Used by ${usageCount} rows` : 'Unused';

        return `
            <div class="batch-image-card" data-image-id="${escapeHtml(img.id)}">
                <img src="${img.url}" class="batch-image-preview" alt="Uploaded label image">
                <div class="batch-image-meta">
                    <div class="image-name-editor" contenteditable="true" data-image-id="${escapeHtml(img.id)}">${escapeHtml(img.name)}</div>
                    <span class="img-match-badge ${usageClass}">${usageText}</span>
                </div>
            </div>
        `;
    }).join('');

    batchImagesList.querySelectorAll('.image-name-editor').forEach(editor => {
        editor.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                e.target.blur();
            }
        });

        editor.addEventListener('blur', (e) => {
            const id = e.target.getAttribute('data-image-id');
            const record = batchImages.find(img => img.id === id);
            const nextName = e.target.innerText.trim();
            if (!record || !nextName) {
                renderBatchImages();
                return;
            }

            const duplicate = batchImages.find(img => img.id !== id && img.name === nextName);
            if (duplicate) {
                e.target.innerText = record.name;
                return;
            }

            record.name = nextName;
            renderBatchTable();
            renderBatchImages();
        });
    });
}

function checkBatchSubmitState() {
    if (batchData.length > 0) {
        batchSubmitBtn.disabled = false;
        batchSubmitBtn.classList.remove('disabled');
    } else {
        batchSubmitBtn.disabled = true;
        batchSubmitBtn.classList.add('disabled');
    }
}

// Batch Prefill
const batchPrefillBtn = document.getElementById('batch-prefill-btn');
const batchPrefillMenu = document.getElementById('batch-prefill-menu');
const batchPrefillSample = document.getElementById('batch-prefill-sample');

if (batchPrefillBtn) {
    batchPrefillBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        batchPrefillMenu.classList.toggle('hidden');
    });
    document.addEventListener('click', () => {
        batchPrefillMenu.classList.add('hidden');
    });
}

if (batchPrefillSample) {
    batchPrefillSample.addEventListener('click', async (e) => {
        e.stopPropagation();
        batchPrefillMenu.classList.add('hidden');
        
        batchData = [
            { brand_name: "ABC", class_type: "STRAIGHT RYE WHISKY", alcohol_content: "45% ALC/VOL", net_contents: "750 ML", image_filename: "brand-label-new1.jpg" },
            { brand_name: "ABC", class_type: "BLENDED RYE WHISKY", alcohol_content: "45% ALC/VOL", net_contents: "750 ML", image_filename: "brand-label-new1.jpg" },
            { brand_name: "12345 IMPORTS", class_type: "RUM WITH COCONUT LIQUEUR", alcohol_content: "18% ALC/VOL.", net_contents: "200 ML", image_filename: "brand-label-new2.jpg" },
            { brand_name: "12345 IMPORTS", class_type: "RUM WITH PINEAPPLE LIQUEUR", alcohol_content: "18% ALC/VOL.", net_contents: "200 ML", image_filename: "brand-label-new2.jpg" }
        ];
        
        try {
            const [res1, res2] = await Promise.all([fetch('/static/sample1.jpg'), fetch('/static/sample2.jpg')]);
            const [blob1, blob2] = await Promise.all([res1.blob(), res2.blob()]);
            batchImages = [];
            upsertBatchImage(new File([blob1], 'brand-label-new1.jpg', { type: 'image/jpeg' }));
            upsertBatchImage(new File([blob2], 'brand-label-new2.jpg', { type: 'image/jpeg' }));
            
            renderBatchTable();
            renderBatchImages();
            checkBatchSubmitState();
        } catch (err) {
            console.error(err);
        }
    });
}

const batchTimerDisplay = document.getElementById('batch-timer-display');
const batchProgressTimer = document.getElementById('batch-progress-timer');

// Batch Submit
if (batchSubmitBtn) {
    batchSubmitBtn.addEventListener('click', async () => {
        batchProgressModal.classList.remove('hidden');
        batchResultsModal.classList.add('hidden');
        batchResultsList.innerHTML = '';
        if (batchTimerDisplay) batchTimerDisplay.classList.add('hidden');
        
        let batchStartTime = Date.now();
        let batchTimerInterval = setInterval(() => {
            const timeStr = `(${((Date.now() - batchStartTime) / 1000).toFixed(1)}s)`;
            if (batchTimerDisplay) batchTimerDisplay.innerText = timeStr;
            if (batchProgressTimer) batchProgressTimer.innerText = timeStr;
        }, 100);
        
        const total = batchData.length;
        let completed = 0;
        let results = [];
        
        for (let i = 0; i < total; i++) {
            const row = batchData[i];
            const imgRecord = findBatchImage(row.image_filename);
            const imgFile = imgRecord?.file;
            
            batchProgressText.innerText = `${completed} / ${total} done`;
            batchProgressFill.style.width = `${(completed / total) * 100}%`;
            
            let resultObj = { row, imgFile, success: false, data: null, error: null };
            
            if (!imgFile) {
                resultObj.error = "Missing image file. Please upload an image matching the filename.";
                results.push(resultObj);
                completed++;
                continue;
            }
            
            const formData = new FormData();
            formData.append('label_file', imgFile);
            
            const stdWarning = "GOVERNMENT WARNING: (1) According to the Surgeon General, women should not drink alcoholic beverages during pregnancy because of the risk of birth defects. (2) Consumption of alcoholic beverages impairs your ability to drive a car or operate machinery, and may cause health problems.";
            const expText = `Brand Name: ${row.brand_name}\nClass/Type: ${row.class_type}\nAlcohol Content: ${row.alcohol_content}\nNet Contents: ${row.net_contents}\nGOVERNMENT WARNING: ${stdWarning}`;
            formData.append('expected_text', expText);
            
            try {
                const response = await fetch('/api/analyze', { method: 'POST', body: formData });
                const json = await response.json();
                if (json.error) {
                    resultObj.error = json.error;
                } else {
                    resultObj.success = true;
                    resultObj.data = json;
                }
            } catch (err) {
                resultObj.error = err.message;
            }
            
            results.push(resultObj);
            completed++;
            batchProgressText.innerText = `${completed} / ${total} done`;
            batchProgressFill.style.width = `${(completed / total) * 100}%`;
        }
        
        setTimeout(() => {
            batchProgressModal.classList.add('hidden');
            clearInterval(batchTimerInterval);
            if (batchTimerDisplay) {
                batchTimerDisplay.innerText = `(${((Date.now() - batchStartTime) / 1000).toFixed(1)}s)`;
                batchTimerDisplay.classList.remove('hidden');
            }
            renderBatchResults(results);
        }, 500);
    });
}

function hasMismatches(data) {
    if (!data || !data.comparison) return true;
    const comp = data.comparison;
    const checks = [
        comp.brand_name, comp.class_type, comp.alcohol_content,
        comp.net_contents, comp.warning_valid
    ];
    return checks.some(c => c === false);
}

function renderBatchResults(results) {
    batchResultsModal.classList.remove('hidden');
    
    results.sort((a, b) => {
        const aFailed = !a.success || hasMismatches(a.data);
        const bFailed = !b.success || hasMismatches(b.data);
        if (aFailed && !bFailed) return -1;
        if (!aFailed && bFailed) return 1;
        return 0;
    });
    
    const approvedCount = results.filter(res => res.success && !hasMismatches(res.data)).length;
    const issueCount = results.length - approvedCount;
    const errorCount = results.filter(res => !!res.error).length;

    let html = `
        <div class="batch-results-summary">
            <div class="summary-metric">
                <span>Total</span>
                <strong>${results.length}</strong>
            </div>
            <div class="summary-metric success">
                <span>Approved</span>
                <strong>${approvedCount}</strong>
            </div>
            <div class="summary-metric danger">
                <span>Needs Review</span>
                <strong>${issueCount}</strong>
            </div>
            <div class="summary-metric muted">
                <span>System / File</span>
                <strong>${errorCount}</strong>
            </div>
        </div>
    `;

    results.forEach((res) => {
        const isFailed = !res.success || hasMismatches(res.data);
        const resultClass = isFailed ? 'danger' : 'success';
        const badgeText = isFailed ? 'Needs Review' : 'Approved';
        const badgeIcon = isFailed ? 'x-circle' : 'check-circle-2';
        
        let issueTotal = res.error ? 1 : 0;
        let detailsHtml = '';
        if (res.error) {
            detailsHtml = `
                <div class="batch-error-panel">
                    <i data-lucide="alert-triangle"></i>
                    <div>
                        <strong>Unable to analyze this row</strong>
                        <p>${escapeHtml(res.error)}</p>
                    </div>
                </div>
            `;
        } else if (res.data) {
            const act = res.data.actual || {};
            const comparison = res.data.comparison || {};
            
            const fields = [
                { label: 'Brand Name', exp: res.row.brand_name, actVal: act.brand_name, match: comparison.brand_name },
                { label: 'Class/Type', exp: res.row.class_type, actVal: act.class_type, match: comparison.class_type },
                { label: 'Alcohol Content', exp: res.row.alcohol_content, actVal: act.alcohol_content, match: comparison.alcohol_content },
                { label: 'Net Contents', exp: res.row.net_contents, actVal: act.net_contents, match: comparison.net_contents },
                { label: 'Government Warning', exp: "Standard Warning", actVal: act.government_warning_exact_text, match: comparison.warning_valid }
            ];
            
            let mismatchesHtml = '';
            let tableRows = '';
            issueTotal = fields.filter(f => f.match === false).length;
            
            fields.forEach(f => {
                if (f.match === false) {
                    mismatchesHtml += `
                        <div class="batch-issue-row">
                            <div class="batch-issue-field">
                                <i data-lucide="alert-circle"></i>
                                <span>${escapeHtml(f.label)}</span>
                            </div>
                            <div class="batch-issue-values">
                                <div>
                                    <span>Expected</span>
                                    <p>${displayValue(f.exp)}</p>
                                </div>
                                <div>
                                    <span>Found</span>
                                    <p>${displayValue(f.actVal)}</p>
                                </div>
                            </div>
                        </div>
                    `;
                }
                
                let statusBadge = '';
                if (f.match === true) statusBadge = `<div class="cell-status success"><i data-lucide="check"></i> Match</div>`;
                else if (f.match === false) statusBadge = `<div class="cell-status danger"><i data-lucide="x"></i> Mismatch</div>`;
                else statusBadge = `<div class="cell-status info">Extracted</div>`;
                
                tableRows += `
                    <div class="batch-detail-row">
                        <div class="batch-detail-field">${escapeHtml(f.label)}</div>
                        <div class="batch-detail-value">
                            <span>Expected</span>
                            <p>${displayValue(f.exp)}</p>
                        </div>
                        <div class="batch-detail-value">
                            <span>Actual</span>
                            <p>${displayValue(f.actVal)}</p>
                        </div>
                        <div>${statusBadge}</div>
                    </div>
                `;
            });
            
            const fullTableHtml = `<div class="batch-detail-grid">${tableRows}</div>`;
            
            if (mismatchesHtml) {
                detailsHtml = `
                    <div class="batch-issues">
                        <div class="batch-issues-heading">${issueTotal} field${issueTotal === 1 ? '' : 's'} need review</div>
                        ${mismatchesHtml}
                    </div>
                `;
            } else {
                detailsHtml = `<div class="success-note"><i data-lucide="check"></i> All fields successfully matched.</div>`;
            }
            
            detailsHtml += `
                <details class="result-details-accordion">
                    <summary>Full extracted details</summary>
                    ${fullTableHtml}
                </details>
            `;
        }
        
        let imgHtml = '';
        if (res.imgFile) {
            const url = URL.createObjectURL(res.imgFile);
            imgHtml = `<img src="${url}" class="batch-thumbnail" alt="Label thumbnail">`;
        } else {
            imgHtml = `<div class="batch-thumbnail placeholder"><i data-lucide="image-off"></i></div>`;
        }
        
        html += `
            <div class="batch-result-item ${resultClass}">
                <div class="batch-result-top">
                    <div class="batch-result-title">
                        ${imgHtml}
                        <div>
                            <h4>${escapeHtml(res.row.brand_name || 'Unknown')}</h4>
                            <span>${escapeHtml(res.row.image_filename || 'No filename')}</span>
                            <small>${escapeHtml(res.row.class_type || 'No class/type')}</small>
                        </div>
                    </div>
                    <div class="batch-result-status">
                        <span class="status-badge ${isFailed ? 'error' : 'success'}"><i data-lucide="${badgeIcon}"></i> ${badgeText}</span>
                        <span class="issue-count">${issueTotal} issue${issueTotal === 1 ? '' : 's'}</span>
                    </div>
                </div>
                ${detailsHtml}
            </div>
        `;
    });
    
    batchResultsList.innerHTML = html;
    lucide.createIcons();
}

function updateButtonState() {
    if (labelImage) {
        analyzeBtn.disabled = false;
    } else {
        analyzeBtn.disabled = true;
    }
}

// Handlers
setupDropzone(expDrop, expFile, file => {
    if(!file.type.startsWith('image/')) return;
    expectedImage = file;
    expPreview.textContent = file.name;
    expPreview.classList.remove('hidden');
});

setupDropzone(lblDrop, lblFile, file => {
    if(!file.type.startsWith('image/')) return;
    labelImage = file;
    
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => {
        lblPreviewImg.src = reader.result;
        lblPreviewImg.classList.remove('hidden');
    };
    updateButtonState();
});

// Dropdown Logic
const prefillBtn = document.getElementById('prefill-dropdown-btn');
const prefillMenu = document.getElementById('prefill-menu');
const prefillSample1 = document.getElementById('prefill-sample-1');
const prefillSample2 = document.getElementById('prefill-sample-2');

if (prefillBtn) {
    prefillBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        prefillMenu.classList.toggle('hidden');
    });
    document.addEventListener('click', () => {
        prefillMenu.classList.add('hidden');
    });
}

if (prefillSample1) {
    prefillSample1.addEventListener('click', async (e) => {
        e.stopPropagation();
        prefillMenu.classList.add('hidden');
        
        try {
            const response = await fetch('/static/sample1.jpg');
            const blob = await response.blob();
            const file = new File([blob], 'brand-label-new1.jpg', { type: 'image/jpeg' });
            
            labelImage = file;
            const reader = new FileReader();
            reader.readAsDataURL(file);
            reader.onload = () => {
                lblPreviewImg.src = reader.result;
                lblPreviewImg.classList.remove('hidden');
            };
            updateButtonState();
        } catch (err) {
            console.error("Failed to load sample image", err);
        }
    });
}

if (prefillSample2) {
    prefillSample2.addEventListener('click', async (e) => {
        e.stopPropagation();
        prefillMenu.classList.add('hidden');
        
        try {
            const response = await fetch('/static/sample2.jpg');
            const blob = await response.blob();
            const file = new File([blob], 'brand-label-new2.jpg', { type: 'image/jpeg' });
            
            labelImage = file;
            const reader = new FileReader();
            reader.readAsDataURL(file);
            reader.onload = () => {
                lblPreviewImg.src = reader.result;
                lblPreviewImg.classList.remove('hidden');
            };
            updateButtonState();
        } catch (err) {
            console.error("Failed to load sample image", err);
        }
    });
}

// Scenarios Logic
const scenarioBtn = document.getElementById('scenario-dropdown-btn');
const scenarioMenu = document.getElementById('scenario-menu');
const scenarioPerfect = document.getElementById('scenario-perfect');
const scenarioSlight = document.getElementById('scenario-slight');
const scenarioMajor = document.getElementById('scenario-major');

if (scenarioBtn) {
    scenarioBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        scenarioMenu.classList.toggle('hidden');
    });
    document.addEventListener('click', () => {
        scenarioMenu.classList.add('hidden');
    });
}

async function loadScenario(text, imagePath = '/static/sample1.jpg', imageName = 'brand-label-new1.jpg') {
    expText.value = text;
    try {
        const response = await fetch(imagePath);
        const blob = await response.blob();
        const file = new File([blob], imageName, { type: 'image/jpeg' });
        
        labelImage = file;
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = () => {
            lblPreviewImg.src = reader.result;
            lblPreviewImg.classList.remove('hidden');
        };
        updateButtonState();
    } catch (err) {
        console.error("Failed to load scenario image", err);
    }
}

if (scenarioPerfect) {
    scenarioPerfect.addEventListener('click', (e) => {
        e.stopPropagation();
        scenarioMenu.classList.add('hidden');
        loadScenario("Brand Name: ABC\nClass/Type: STRAIGHT RYE WHISKY\nAlcohol Content: 45% ALC/VOL\nNet Contents: 750 ML\nGOVERNMENT WARNING: (1) According to the Surgeon General, women should not drink alcoholic beverages during pregnancy because of the risk of birth defects. (2) Consumption of alcoholic beverages impairs your ability to drive a car or operate machinery, and may cause health problems.");
    });
}
if (scenarioSlight) {
    scenarioSlight.addEventListener('click', (e) => {
        e.stopPropagation();
        scenarioMenu.classList.add('hidden');
        loadScenario("Brand Name: 12345 IMPORTS\nClass/Type: RUM WITH PINEAPPLE LIQUEUR\nAlcohol Content: 18% ALC/VOL.\nNet Contents: 200 ML\nGOVERNMENT WARNING: (1) According to the Surgeon General, women should not drink alcoholic beverages during pregnancy because of the risk of birth defects. (2) Consumption of alcoholic beverages impairs your ability to drive a car or operate machinery, and may cause health problems.", "/static/sample2.jpg", "brand-label-new2.jpg");
    });
}
if (scenarioMajor) {
    scenarioMajor.addEventListener('click', (e) => {
        e.stopPropagation();
        scenarioMenu.classList.add('hidden');
        loadScenario("Brand Name: ABC\nClass/Type: STRAIGHT RYE WHISKY\nAlcohol Content: 40% ALC/VOL\nNet Contents: 1 L\nGOVERNMENT WARNING: (1) According to the Surgeon General, women should not drink alcoholic beverages during pregnancy because of the risk of birth defects. (2) Consumption of alcoholic beverages impairs your ability to drive a car or operate machinery, and may cause health problems.");
    });
}

// Analyze
analyzeBtn.addEventListener('click', async () => {
    if (!labelImage) return;

    // UI Feedback
    analyzeBtn.disabled = true;
    analyzeBtn.innerHTML = `<i data-lucide="loader" class="spin"></i> Processing...`;
    lucide.createIcons();
    
    resultsModal.classList.remove('hidden');
    const copyAllBtn = document.getElementById('copy-all-actual');
    if (copyAllBtn) copyAllBtn.style.display = 'none';
    overallStatus.className = 'status-badge pending';
    overallStatus.innerHTML = '<i data-lucide="loader" class="spin"></i> Analyzing Images...';
    tableBody.innerHTML = '';
    lucide.createIcons();

    let startTime = Date.now();
    timerDisplay.classList.remove('hidden');
    timerDisplay.textContent = '(0.0s)';
    timerInterval = setInterval(() => {
        const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
        timerDisplay.textContent = `(${elapsed}s)`;
    }, 100);

    // Prepare Data
    const formData = new FormData();
    formData.append('label_file', labelImage);
    formData.append('expected_text', expText.value);
    if (expectedImage) {
        formData.append('expected_file', expectedImage);
    }

    try {
        const response = await fetch('/api/analyze', { method: 'POST', body: formData });
        const data = await response.json();
        
        if (data.error) {
            showError(data.error);
        } else {
            renderResults(data);
        }
    } catch (err) {
        showError(err.message);
    } finally {
        clearInterval(timerInterval);
        analyzeBtn.disabled = false;
        analyzeBtn.innerHTML = `<i data-lucide="scan-search"></i> Analyze Label`;
        lucide.createIcons();
    }
});

function showError(msg) {
    overallStatus.className = 'status-badge error';
    overallStatus.innerHTML = '<i data-lucide="alert-triangle"></i> System Error';
    tableBody.innerHTML = `<div class="error-explanation">${escapeHtml(msg)}</div>`;
    lucide.createIcons();
}

function renderResults(data) {
    tableBody.innerHTML = '';
    let allValid = true;

    const addRow = (fieldLabel, expectedVal, actualVal, matchStatus, explanationHtml = '') => {
        const isInfoOnly = matchStatus === null || matchStatus === undefined;
        let statusHtml = '';

        if (isInfoOnly) {
            statusHtml = ``;
        } else {
            if (matchStatus) {
                statusHtml = `<div class="cell-status pass"><i data-lucide="check-circle-2"></i> Match</div>`;
            } else {
                statusHtml = `<div class="cell-status fail"><i data-lucide="x-circle"></i> Mismatch</div>`;
                allValid = false;
            }
        }

        const actualText = String(actualVal ?? '').trim();

        let html = `
            <div class="table-row">
                <div class="cell-field">${escapeHtml(fieldLabel)}</div>
                <div class="cell-expected">${displayValue(expectedVal)}</div>
                <div class="cell-actual">
                    <div class="actual-content-wrapper">
                        <span>${displayValue(actualVal)}</span>
                        ${actualText ? `<button class="copy-btn" data-value="${encodeURIComponent(actualText)}" onclick="copyToClipboard(this)" title="Copy value"><i data-lucide="copy" class="copy-icon"></i></button>` : ''}
                    </div>
                </div>
                ${statusHtml}
            </div>
        `;
        
        if (explanationHtml) {
            html += `<div class="error-explanation">${explanationHtml}</div>`;
        }

        tableBody.insertAdjacentHTML('beforeend', html);
    };

    const hasExpected = !!data.expected;
    const exp = data.expected || {};
    const act = data.actual || {};
    const comp = data.comparison || {};

    // Standard Fields
    addRow('Brand Name', exp.brand_name, act.brand_name, hasExpected ? comp.brand_name : null);
    addRow('Class/Type', exp.class_type, act.class_type, hasExpected ? comp.class_type : null);
    addRow('Alcohol Content', exp.alcohol_content, act.alcohol_content, hasExpected ? comp.alcohol_content : null);
    addRow('Net Contents', exp.net_contents, act.net_contents, hasExpected ? comp.net_contents : null);

    // Warning
    const warnValid = comp.warning_valid;
    if (!warnValid) allValid = false;
    
    let warnExplanation = '';
    if (!warnValid) {
        warnExplanation = `
            <strong>Federal Warning Requirement Failed:</strong><br>
            Expected strictly: <em>${escapeHtml(comp.warning_details?.expected || '')}</em>
        `;
    }

    addRow('Government Warning', 'Standard TTB Warning', act.government_warning_exact_text, warnValid, warnExplanation);

    const copyAllBtn = document.getElementById('copy-all-actual');
    if (copyAllBtn) {
        copyAllBtn.style.display = 'inline-flex';
        const allActualText = `Brand Name: ${act.brand_name || 'N/A'}
Class/Type: ${act.class_type || 'N/A'}
Alcohol Content: ${act.alcohol_content || 'N/A'}
Net Contents: ${act.net_contents || 'N/A'}
Government Warning:
${act.government_warning_exact_text || 'N/A'}`;
        copyAllBtn.setAttribute('data-value', encodeURIComponent(allActualText));
        copyAllBtn.onclick = function() { copyToClipboard(this); };
    }

    if (allValid) {
        overallStatus.className = 'status-badge success';
        overallStatus.innerHTML = '<i data-lucide="check-circle-2"></i> Approved';
    } else {
        overallStatus.className = 'status-badge error';
        overallStatus.innerHTML = '<i data-lucide="alert-triangle"></i> Issues Found';
    }

    lucide.createIcons();
}

// Copy to clipboard helper
window.copyToClipboard = function(btn) {
    const text = decodeURIComponent(btn.getAttribute('data-value'));
    navigator.clipboard.writeText(text).then(() => {
        const originalHtml = btn.innerHTML;
        btn.innerHTML = '<i data-lucide="check" class="copy-icon text-success"></i>';
        lucide.createIcons({ root: btn });
        setTimeout(() => {
            btn.innerHTML = originalHtml;
            lucide.createIcons({ root: btn });
        }, 1500);
    });
};

// Add simple spin animation class via CSS injection
const style = document.createElement('style');
style.innerHTML = `
    @keyframes spin { 100% { transform: rotate(360deg); } }
    .spin { animation: spin 2s linear infinite; }
`;
document.head.appendChild(style);
