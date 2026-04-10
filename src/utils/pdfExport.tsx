import jsPDF from 'jspdf';

export const exportToPDF = async (elementId: string, filename: string) => {
  const element = document.getElementById(elementId);
  if (!element) {
    alert('Could not find content to export.');
    return;
  }

  try {
    // Show loading indicator
    const loadingDiv = document.createElement('div');
    loadingDiv.id = 'pdf-loading';
    loadingDiv.style.cssText = `
      position: fixed;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      background: rgba(0,0,0,0.5);
      z-index: 10000;
      display: flex;
      align-items: center;
      justify-content: center;
    `;
    loadingDiv.innerHTML = `
      <div style="background: white; padding: 20px; border-radius: 10px; text-align: center;">
        <div style="margin-bottom: 10px; font-size: 16px; color: #166534;">Generating PDF...</div>
        <div style="width: 40px; height: 40px; border: 3px solid #f3f3f3; border-top: 3px solid #166534; 
                    border-radius: 50%; animation: spin 1s linear infinite; margin: 0 auto;"></div>
        <p style="margin-top: 10px; font-size: 12px; color: #666;">Please wait...</p>
      </div>
      <style>
        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
      </style>
    `;
    document.body.appendChild(loadingDiv);

    // Clone the element to avoid modifying original
    const cloneElement = element.cloneNode(true) as HTMLElement;
    cloneElement.style.width = '800px';
    cloneElement.style.padding = '20px';
    cloneElement.style.backgroundColor = 'white';
    cloneElement.style.position = 'absolute';
    cloneElement.style.left = '-9999px';
    cloneElement.style.top = '0';
    document.body.appendChild(cloneElement);

    // Use html2canvas only for the clone
    const html2canvas = (await import('html2canvas')).default;
    const canvas = await html2canvas(cloneElement, {
      scale: 2,
      backgroundColor: '#ffffff',
      logging: false,
      useCORS: true,
    });

    // Remove the clone
    document.body.removeChild(cloneElement);

    const imgData = canvas.toDataURL('image/png');
    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
    });
    
    const imgWidth = 190;
    const pageHeight = 277;
    const imgHeight = (canvas.height * imgWidth) / canvas.width;
    let heightLeft = imgHeight;
    let position = 0;
    
    pdf.addImage(imgData, 'PNG', 10, position + 10, imgWidth, imgHeight);
    heightLeft -= pageHeight;
    
    while (heightLeft > 0) {
      position = position - pageHeight;
      pdf.addPage();
      pdf.addImage(imgData, 'PNG', 10, position + 10, imgWidth, imgHeight);
      heightLeft -= pageHeight;
    }
    
    // Auto save
    pdf.save(`${filename}.pdf`);
    
    // Remove loading indicator
    document.body.removeChild(loadingDiv);
    
  } catch (error) {
    console.error('Error:', error);
    alert('Failed to generate PDF. Please use the Print button instead.');
    const loadingElement = document.getElementById('pdf-loading');
    if (loadingElement) loadingElement.remove();
  }
};

export const printElement = (elementId: string, title: string) => {
  const element = document.getElementById(elementId);
  if (!element) {
    alert('Could not find content to print.');
    return;
  }

  const printContent = element.cloneNode(true) as HTMLElement;
  const originalTitle = document.title;
  document.title = title;
  
  const printWindow = window.open('', '_blank', 'width=800,height=600');
  if (!printWindow) {
    alert('Please allow pop-ups to print.');
    return;
  }
  
  const styles = Array.from(document.querySelectorAll('link[rel="stylesheet"], style'));
  let stylesHTML = '';
  styles.forEach((style) => {
    if (style.tagName === 'LINK') {
      stylesHTML += `<link rel="stylesheet" href="${(style as HTMLLinkElement).href}">`;
    } else {
      stylesHTML += `<style>${style.innerHTML}</style>`;
    }
  });
  
  printWindow.document.write(`
    <!DOCTYPE html>
    <html>
      <head>
        <title>${title}</title>
        <meta charset="UTF-8">
        ${stylesHTML}
        <style>
          body { padding: 20px; font-family: Arial, sans-serif; background: white; }
          .no-print, button { display: none !important; }
          @media print { body { padding: 0; margin: 0; } }
        </style>
      </head>
      <body>${printContent.outerHTML}</body>
    </html>
  `);
  
  printWindow.document.close();
  document.title = originalTitle;
};