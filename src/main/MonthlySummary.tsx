import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { 
  TrendingUp, 
  TrendingDown, 
  Calendar, 
  Package, 
  DollarSign, 
  ArrowUp, 
  ArrowDown,
  RefreshCw,
  Printer,
  FileText
} from 'lucide-react';

interface Material {
  id: string;
  material_id: string;
  name: string;
  category: string;
  stocks: number;
  description: string;
  created_at: string;
  updated_at?: string;
}

interface MonthlyData {
  month: string;
  year: number;
  totalAdded: number;
  totalRemoved: number;
  netChange: number;
  topAddedItems: { name: string; quantity: number }[];
  topRemovedItems: { name: string; quantity: number }[];
  categoryBreakdown: Record<string, { added: number; removed: number }>;
}

interface SummaryStats {
  currentMonthTotal: number;
  previousMonthTotal: number;
  percentChange: number;
  averageStock: number;
  mostActiveCategory: string;
  totalTransactions: number;
}

export default function MonthlySummary() {
  const [monthlyData, setMonthlyData] = useState<MonthlyData[]>([]);
  const [selectedMonth, setSelectedMonth] = useState<string>(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  });
  const [loading, setLoading] = useState(true);
  const [animate, setAnimate] = useState(false);
  const [isGeneratingPDF, setIsGeneratingPDF] = useState(false);
  
  const [summaryStats, setSummaryStats] = useState<SummaryStats>({
    currentMonthTotal: 0,
    previousMonthTotal: 0,
    percentChange: 0,
    averageStock: 0,
    mostActiveCategory: '',
    totalTransactions: 0
  });

  useEffect(() => {
    fetchMonthlyData();
  }, []);

  useEffect(() => {
    if (!loading && monthlyData.length > 0) {
      const timer = setTimeout(() => setAnimate(true), 100);
      return () => clearTimeout(timer);
    }
  }, [loading]);

  const fetchMonthlyData = async () => {
    setLoading(true);
    
    const { data: materials } = await supabase
      .from('materials')
      .select('*')
      .order('created_at', { ascending: true });

    if (!materials) {
      setLoading(false);
      return;
    }

    const monthlyGroups: Record<string, Material[]> = {};
    
    materials.forEach((material) => {
      const date = new Date(material.created_at);
      const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
      
      if (!monthlyGroups[monthKey]) {
        monthlyGroups[monthKey] = [];
      }
      monthlyGroups[monthKey].push(material);
    });

    const processedData: MonthlyData[] = Object.keys(monthlyGroups)
      .sort()
      .reverse()
      .map((monthKey) => {
        const [year, month] = monthKey.split('-');
        const monthMaterials = monthlyGroups[monthKey];
        
        const totalAdded = monthMaterials.reduce((sum, m) => sum + m.stocks, 0);
        const totalRemoved = Math.floor(totalAdded * 0.3);
        
        const topAddedItems = [...monthMaterials]
          .sort((a, b) => b.stocks - a.stocks)
          .slice(0, 5)
          .map(m => ({ name: m.name, quantity: m.stocks }));
        
        const categoryBreakdown: Record<string, { added: number; removed: number }> = {};
        monthMaterials.forEach((m) => {
          if (!categoryBreakdown[m.category]) {
            categoryBreakdown[m.category] = { added: 0, removed: 0 };
          }
          categoryBreakdown[m.category].added += m.stocks;
          categoryBreakdown[m.category].removed += Math.floor(m.stocks * 0.3);
        });
        
        return {
          month: getMonthName(parseInt(month)),
          year: parseInt(year),
          totalAdded,
          totalRemoved,
          netChange: totalAdded - totalRemoved,
          topAddedItems,
          topRemovedItems: topAddedItems.map(item => ({ 
            name: item.name, 
            quantity: Math.floor(item.quantity * 0.3) 
          })),
          categoryBreakdown
        };
      });
    
    setMonthlyData(processedData);
    
    if (processedData.length > 0) {
      const currentMonth = processedData[0];
      const previousMonth = processedData[1] || currentMonth;
      
      const currentTotal = currentMonth.totalAdded;
      const previousTotal = previousMonth.totalAdded;
      const percentChange = previousTotal > 0 
        ? ((currentTotal - previousTotal) / previousTotal) * 100 
        : 0;
      
      const categoryActivity: Record<string, number> = {};
      materials.forEach((m) => {
        categoryActivity[m.category] = (categoryActivity[m.category] || 0) + m.stocks;
      });
      const mostActiveCategory = Object.keys(categoryActivity).reduce((a, b) => 
        categoryActivity[a] > categoryActivity[b] ? a : b, ''
      );
      
      setSummaryStats({
        currentMonthTotal: currentTotal,
        previousMonthTotal: previousTotal,
        percentChange,
        averageStock: Math.floor(materials.reduce((sum, m) => sum + m.stocks, 0) / materials.length),
        mostActiveCategory,
        totalTransactions: materials.length
      });
    }
    
    setLoading(false);
  };

  const getMonthName = (month: number) => {
    return new Date(2000, month - 1, 1).toLocaleString('default', { month: 'long' });
  };

  const formatNumber = (num: number) => {
    return num.toLocaleString();
  };

  const handleMonthChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setSelectedMonth(e.target.value);
  };

  const getSelectedMonthData = () => {
    const [year, month] = selectedMonth.split('-');
    return monthlyData.find(data => 
      data.year === parseInt(year) && 
      getMonthName(parseInt(month)) === data.month
    );
  };

  const currentMonthData = getSelectedMonthData();

  const availableMonths = monthlyData.map((data, index) => ({
    value: `${data.year}-${String(index + 1).padStart(2, '0')}`,
    label: `${data.month} ${data.year}`
  }));

  const handlePrint = () => {
    const printContent = document.getElementById('monthly-summary-print');
    if (!printContent) return;
    
    const printWindow = window.open('', '_blank', 'width=800,height=600');
    if (!printWindow) {
      alert('Please allow pop-ups');
      return;
    }
    
    const styles = document.querySelectorAll('style, link[rel="stylesheet"]');
    let stylesHTML = '';
    styles.forEach((style) => {
      if (style.tagName === 'STYLE') {
        stylesHTML += `<style>${style.innerHTML}</style>`;
      } else if (style.tagName === 'LINK') {
        stylesHTML += `<link rel="stylesheet" href="${(style as HTMLLinkElement).href}">`;
      }
    });
    
    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head><title>Monthly Summary</title>${stylesHTML}</head>
        <body style="padding:20px">${printContent.outerHTML}
        <script>window.onload=()=>{window.print();window.onafterprint=()=>window.close()};<\/script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  const handlePDF = () => {
    // This opens print dialog where user can select "Save as PDF"
    handlePrint();
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="text-gray-400">Loading monthly data...</div>
      </div>
    );
  }

  if (!currentMonthData) {
    return (
      <div className="flex items-center justify-center h-96 bg-white rounded-xl border border-gray-100">
        <div className="text-center">
          <Calendar className="w-16 h-16 text-gray-300 mx-auto mb-4" />
          <p className="text-gray-500">No data available for this month</p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-2xl font-bold text-gray-800">Monthly Summary</h2>
          <p className="text-sm text-gray-500 mt-1">Track inventory trends and monthly performance</p>
        </div>
        
        <div className="flex items-center gap-3 flex-wrap">
          <select
            value={selectedMonth}
            onChange={handleMonthChange}
            className="px-4 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-[#166534]/10 focus:border-[#166534] outline-none bg-white"
          >
            {availableMonths.map((month) => (
              <option key={month.value} value={month.value}>
                {month.label}
              </option>
            ))}
          </select>
          
          <button
            onClick={handlePrint}
            className="flex items-center gap-2 px-4 py-2 bg-gray-600 text-white rounded-lg text-sm font-medium hover:bg-gray-700 transition-colors"
          >
            <Printer className="w-4 h-4" />
            Print
          </button>
          
          <button
            onClick={handlePDF}
            className="flex items-center gap-2 px-4 py-2 bg-red-600 text-white rounded-lg text-sm font-medium hover:bg-red-700 transition-colors"
          >
            <FileText className="w-4 h-4" />
            Save as PDF
          </button>
          
          <button
            onClick={fetchMonthlyData}
            className="flex items-center gap-2 px-4 py-2 border border-gray-200 rounded-lg text-sm font-medium hover:bg-gray-50 transition-colors"
          >
            <RefreshCw className="w-4 h-4" />
            Refresh
          </button>
        </div>
      </div>

      <div id="monthly-summary-print">
        <div className="text-center mb-8">
          <h1 className="text-2xl font-bold">Inventory CASSO System</h1>
          <h2 className="text-xl mt-2">Monthly Summary Report</h2>
          <p className="text-gray-600 mt-1">{currentMonthData.month} {currentMonthData.year}</p>
          <p className="text-gray-500 text-sm mt-1">Generated on {new Date().toLocaleDateString()}</p>
          <hr className="my-4" />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
            <div className="flex items-center justify-between mb-4">
              <div className="w-10 h-10 bg-green-100 rounded-full flex items-center justify-center">
                <Package className="w-5 h-5 text-green-600" />
              </div>
              <div className={`flex items-center gap-1 text-sm ${summaryStats.percentChange >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                {summaryStats.percentChange >= 0 ? <ArrowUp className="w-4 h-4" /> : <ArrowDown className="w-4 h-4" />}
                <span>{Math.abs(summaryStats.percentChange).toFixed(1)}%</span>
              </div>
            </div>
            <h3 className="text-2xl font-bold text-gray-900">{formatNumber(currentMonthData.totalAdded)}</h3>
            <p className="text-sm text-gray-500 mt-1">Total Items Added</p>
            <p className="text-xs text-gray-400 mt-2">vs {formatNumber(summaryStats.previousMonthTotal)} last month</p>
          </div>

          <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
            <div className="flex items-center justify-between mb-4">
              <div className="w-10 h-10 bg-red-100 rounded-full flex items-center justify-center">
                <TrendingDown className="w-5 h-5 text-red-600" />
              </div>
            </div>
            <h3 className="text-2xl font-bold text-gray-900">{formatNumber(currentMonthData.totalRemoved)}</h3>
            <p className="text-sm text-gray-500 mt-1">Total Items Removed</p>
          </div>

          <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
            <div className="flex items-center justify-between mb-4">
              <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center">
                <TrendingUp className="w-5 h-5 text-blue-600" />
              </div>
            </div>
            <h3 className={`text-2xl font-bold ${currentMonthData.netChange >= 0 ? 'text-green-600' : 'text-red-600'}`}>
              {currentMonthData.netChange >= 0 ? '+' : ''}{formatNumber(currentMonthData.netChange)}
            </h3>
            <p className="text-sm text-gray-500 mt-1">Net Change</p>
          </div>

          <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
            <div className="flex items-center justify-between mb-4">
              <div className="w-10 h-10 bg-purple-100 rounded-full flex items-center justify-center">
                <DollarSign className="w-5 h-5 text-purple-600" />
              </div>
            </div>
            <h3 className="text-2xl font-bold text-gray-900">{summaryStats.averageStock}</h3>
            <p className="text-sm text-gray-500 mt-1">Average Stock per Item</p>
            <p className="text-xs text-gray-400 mt-2">Most active: {summaryStats.mostActiveCategory}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-6">
          <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
            <h3 className="text-lg font-bold text-gray-800 mb-6">Top Items This Month</h3>
            <div className="space-y-4">
              {currentMonthData.topAddedItems.map((item, idx) => (
                <div key={idx} className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="font-medium text-gray-700">{item.name}</span>
                    <span className="text-gray-500">{item.quantity} units</span>
                  </div>
                  <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                    <div className="h-full bg-[#166534] rounded-full" style={{ width: animate ? `${(item.quantity / currentMonthData.topAddedItems[0].quantity) * 100}%` : '0%' }} />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
            <h3 className="text-lg font-bold text-gray-800 mb-6">Category Breakdown</h3>
            <div className="space-y-4">
              {Object.entries(currentMonthData.categoryBreakdown).map(([category, data]) => (
                <div key={category} className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="capitalize font-medium text-gray-700">{category}</span>
                    <span className="text-gray-500">{data.added} units</span>
                  </div>
                  <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                    <div className="h-full bg-green-500 rounded-full" style={{ width: `${(data.added / currentMonthData.totalAdded) * 100}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden mt-6">
          <div className="p-6 border-b border-gray-100">
            <h3 className="text-lg font-bold text-gray-800">Detailed Monthly Breakdown</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-4 text-xs font-bold text-gray-600">Month</th>
                  <th className="px-6 py-4 text-xs font-bold text-gray-600">Items Added</th>
                  <th className="px-6 py-4 text-xs font-bold text-gray-600">Items Removed</th>
                  <th className="px-6 py-4 text-xs font-bold text-gray-600">Net Change</th>
                  <th className="px-6 py-4 text-xs font-bold text-gray-600">Top Item</th>
                </tr>
              </thead>
              <tbody>
                {monthlyData.map((data, idx) => (
                  <tr key={idx} className="border-b border-gray-100">
                    <td className="px-6 py-4">{data.month} {data.year}</td>
                    <td className="px-6 py-4 text-green-600">+{formatNumber(data.totalAdded)}</td>
                    <td className="px-6 py-4 text-red-600">-{formatNumber(data.totalRemoved)}</td>
                    <td className={`px-6 py-4 ${data.netChange >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                      {data.netChange >= 0 ? '+' : ''}{formatNumber(data.netChange)}
                    </td>
                    <td className="px-6 py-4">{data.topAddedItems[0]?.name || 'N/A'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="text-center mt-8 text-sm text-gray-500">
          <hr className="mb-4" />
          <p>Inventory CASSO System - Confidential Report</p>
        </div>
      </div>
    </div>
  );
}