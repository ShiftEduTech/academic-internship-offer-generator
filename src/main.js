import html2pdf from 'html2pdf.js';

// Helper to format dates (YYYY-MM-DD -> DD/MM/YYYY) for this specific template
function formatDate(dateString) {
  if (!dateString) return '';
  const date = new Date(dateString);
  const d = String(date.getDate()).padStart(2, '0');
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const y = date.getFullYear();
  return `${d}/${m}/${y}`;
}

// Helper for "May/2026" format
function formatMonthYear(dateString) {
  if (!dateString) return '';
  const date = new Date(dateString);
  const m = date.toLocaleString('default', { month: 'short' });
  const y = date.getFullYear();
  return `${m}/${y}`;
}

document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('offerForm');
  const generateBtn = document.getElementById('generateBtn');
  const btnText = generateBtn.querySelector('.btn-text');
  const spinner = generateBtn.querySelector('.loading-spinner');

  form.addEventListener('submit', async (e) => {
    e.preventDefault();

    // 1. UI Loading State
    const originalBtnText = btnText.textContent;
    btnText.textContent = 'Generating...';
    spinner.classList.remove('hidden');
    generateBtn.disabled = true;

    try {
      // 2. Capture & Clean Values
      const inputData = {
        offerDate: document.getElementById('offerDate').value,
        name: document.getElementById('studentName').value.trim(),
        pin: document.getElementById('studentPin').value.trim(),
        address: document.getElementById('studentAddress').value.trim(),
        techFocus: document.getElementById('techFocus').value.trim(),
        duration: document.getElementById('duration').value.trim(),
        startDate: document.getElementById('startDate').value,
        endDate: document.getElementById('endDate').value, // YYYY-MM or YYYY-MM-DD
      };

      // 3. Validation
      if (new Date(inputData.startDate) > new Date(inputData.offerDate)) {
        // It's possible training starts after offer, which is normal.
        // But Start Date should not be after End Date (logic check)
      }

      // Simple logic check: Start vs End
      // End date might be just YYYY-MM, so defaults to 1st of month.
      // Let's rely on basic sanity.

      if (!inputData.name || !inputData.pin) {
        throw new Error("Please fill in all required fields.");
      }

      // 4. Inject Values into Hidden Template
      document.getElementById('pdf-date').textContent = formatDate(inputData.offerDate);
      document.getElementById('pdf-name').textContent = inputData.name;
      document.getElementById('pdf-pin').textContent = inputData.pin;
      document.getElementById('pdf-address').textContent = inputData.address;
      document.getElementById('pdf-name-body').textContent = inputData.name;
      document.getElementById('pdf-tech-focus').textContent = inputData.techFocus;
      document.getElementById('pdf-tech-focus-2').textContent = inputData.techFocus;
      document.getElementById('pdf-duration').textContent = inputData.duration;
      document.getElementById('pdf-start-date').textContent = formatDate(inputData.startDate);

      // End Date formatting
      if (inputData.endDate.length === 7) { // YYYY-MM
        const [y, m] = inputData.endDate.split('-');
        const dateObj = new Date(y, m - 1);
        const monthName = dateObj.toLocaleString('default', { month: 'long' });
        document.getElementById('pdf-end-date').textContent = `${monthName}/${y}`;
      } else {
        document.getElementById('pdf-end-date').textContent = formatMonthYear(inputData.endDate);
      }

      // 5. Configure PDF Options
      // Sanitize filename to prevent weird characters
      const safeName = inputData.name.replace(/[^a-z0-9]/gi, '_').substring(0, 50);
      const fileName = `${safeName}_Offer_Letter.pdf`;

      const element = document.getElementById('offer-letter-template');

      const opt = {
        margin: 0,
        filename: fileName,
        image: { type: 'png' },  // PNG = lossless, no compression artifacts for print
        html2canvas: {
          scale: 3, // Higher scale (3x) for crisp color printing
          useCORS: true,
          scrollY: 0,
          logging: false,
          letterRendering: true,
          backgroundColor: '#ffffff'  // Ensures solid white background in print
        },
        jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
      };

      // 6. Generate and Save
      await new Promise(resolve => setTimeout(resolve, 500)); // Wait for render
      await html2pdf().set(opt).from(element).save();

    } catch (err) {
      console.error('PDF Generation Error:', err);
      alert('Error: ' + (err.message || 'Failed to generate PDF.'));
    } finally {
      // 7. Reset UI
      btnText.textContent = originalBtnText; // Restore original text
      spinner.classList.add('hidden');
      generateBtn.disabled = false;
    }
  });
});
