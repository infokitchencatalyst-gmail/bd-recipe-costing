import React, { useState, useEffect } from 'react';
import { 
  Calculator, 
  ShieldCheck, 
  Mail, 
  Info, 
  Menu, 
  X
} from 'lucide-react';

// --- FIXED FINANCIAL CONSTANTS ---
const LARGE_OVERHEAD_RATE = 28;      
const SMALL_OVERHEAD_RATE = 22;      
const FOODCOURT_OVERHEAD_RATE = 18;  
const CLOUD_KITCHEN_OVERHEAD_RATE = 15; 
const HOME_CHEF_OVERHEAD_RATE = 9; 

const FOODCOURT_REVENUE_SHARE_RATE = 22; 
const DEFAULT_PROFIT_RATE = 60; 
const FOODCOURT_PROFIT_RATE = 38; 

const otherCostRate = 5;            
const homeDeliverySurchargeRate = 4; 
const vatRate = 5;                  
const foodpandaCommissionRate = 30; 

const STORAGE_KEY = 'BD_RECIPE_CALCULATOR_STATE';

const UNITS_OPTIONS = [
  { label: 'gram (g)', value: 'g', multiplier: 1 },
  { label: 'milliliter (ml)', value: 'ml', multiplier: 1 },
  { label: 'piece (pc)', value: 'pc', multiplier: 1 },
];

const UNITS_MAP = UNITS_OPTIONS.reduce((acc, unit) => {
  acc[unit.value] = unit;
  return acc;
}, {});

const CATEGORY_OPTIONS = [
  "--- Select Category ---",
  "Bakery Items", "Pastry Items", "Breakfast", "Brunch",
  "Wedding Menu", "Festival Menu", "Lunch Box",
  "Appetizers", "Salad", "Soup", "Main Course", "Main Dish", "Sides", "Curry", 
  "Rice & Bread", "Pizza & Pasta", "Sauce and Condiments", "Dessert", 
  "Drinks & Juice", "Minarel Water", "Tea and Coofee"
];

const PORTION_OPTIONS = ["--- Select Portion ---", "1:1", "1:2", "1:3", "1:4", "1:6"];

const formatCurrency = (value) => `৳ ${value.toFixed(2)}`;

// --- UI Component: Costing Page (Replicated from index.html) ---
const CostingPage = () => {
  const [state, setState] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        return {
          restaurantName: '', address: '', recipeName: '',
          category: CATEGORY_OPTIONS[0], portion: PORTION_OPTIONS[0],
          recipeItems: [], newIngredientName: '', newUnitCost: '', quantityValue: '', quantityUnit: 'g',
          editingItemId: null,
          ...JSON.parse(saved)
        };
      }
    } catch (err) {
      console.error("Error loading state from localStorage:", err);
    }
    return {
      restaurantName: '', address: '', recipeName: '',
      category: CATEGORY_OPTIONS[0], portion: PORTION_OPTIONS[0],
      recipeItems: [], newIngredientName: '', newUnitCost: '', quantityValue: '', quantityUnit: 'g',
      editingItemId: null
    };
  });

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }, [state]);

  const handleInputChange = (field, value) => {
    setState(prev => ({ ...prev, [field]: value }));
  };

  const getCurrentPortion = () => {
    if (state.portion.includes(':')) {
      return parseFloat(state.portion.split(':')[1]);
    }
    return 1;
  };

  const calculateCostsForScenario = (overheadRate) => {
    const totalIngredientCost = state.recipeItems.reduce((acc, item) => {
      let unitCost = parseFloat(item.unitCost) || 0;
      let ingredientCost = 0;
      if (unitCost > 0) {
        const itemUnit = UNITS_MAP[item.quantityUnit];
        const baseQuantity = parseFloat(item.quantityValue) * (itemUnit ? itemUnit.multiplier : 1);
        ingredientCost = unitCost * baseQuantity;
      }
      return acc + ingredientCost;
    }, 0);

    const overheadAmount = totalIngredientCost * (overheadRate / 100);
    const otherCostAmount = totalIngredientCost > 0 ? (totalIngredientCost * (otherCostRate / 100)) : 0;
    const totalProductionCost = totalIngredientCost + overheadAmount + otherCostAmount;
    
    let currentProfitRate = (overheadRate === FOODCOURT_OVERHEAD_RATE) ? FOODCOURT_PROFIT_RATE : DEFAULT_PROFIT_RATE;
    const profitAmount = totalProductionCost * (currentProfitRate / 100);
    const targetNetRevenue = totalProductionCost + profitAmount;
    
    let revenueShareAmount = 0;
    let revenueShareRateUsed = 0;
    let dineInBaseNeeded = targetNetRevenue;

    const vatFactor = 1 + (vatRate / 100);

    if (overheadRate === FOODCOURT_OVERHEAD_RATE) {
      revenueShareRateUsed = FOODCOURT_REVENUE_SHARE_RATE; 
      const shareFactor = 1 - (revenueShareRateUsed / 100); 
      dineInBaseNeeded = targetNetRevenue > 0 ? (targetNetRevenue / shareFactor) : 0;
      revenueShareAmount = dineInBaseNeeded * (revenueShareRateUsed / 100);
    }
    
    const dineInMRP = dineInBaseNeeded * vatFactor; 
    const homeDeliverySurchargeAmount = dineInMRP * (homeDeliverySurchargeRate / 100);
    const homeDeliveryMRP = targetNetRevenue > 0 ? (dineInMRP + homeDeliverySurchargeAmount) : 0; 

    let foodpandaMRP = 0;
    if (targetNetRevenue > 0) {
      const fpCommissionFactor = 1 - (foodpandaCommissionRate / 100); 
      const fpBasePriceNeeded = targetNetRevenue / fpCommissionFactor;
      foodpandaMRP = fpBasePriceNeeded * vatFactor;
    }

    return {
      totalIngredientCost, overheadAmount, totalProductionCost, profitAmount,
      otherCostAmount, revenueShareAmount, revenueShareRateUsed,
      dineInMRP, homeDeliveryMRP, foodpandaMRP, overheadRateUsed: overheadRate,
    };
  };

  const handleSaveItemOrAdd = () => {
    const name = state.newIngredientName.trim();
    const unitCost = parseFloat(state.newUnitCost) || 0;
    const quantity = parseFloat(state.quantityValue) || 0;
    const baseUnit = state.quantityUnit;
    
    if (name === '' || unitCost <= 0 || quantity <= 0) return; 

    if (state.editingItemId) {
      setState(prev => ({
        ...prev,
        recipeItems: prev.recipeItems.map(item => 
          item.tempId === prev.editingItemId 
            ? { ...item, name, unitCost, quantityValue: quantity, quantityUnit: baseUnit, baseUnit } 
            : item
        ),
        newIngredientName: '', newUnitCost: '', quantityValue: '', quantityUnit: 'g', editingItemId: null
      }));
    } else {
      const newId = Date.now().toString() + Math.random().toString(36).substring(2, 9);
      setState(prev => ({
        ...prev,
        recipeItems: [...prev.recipeItems, {
          tempId: newId, name, unitCost, baseUnit, quantityValue: quantity, quantityUnit: baseUnit
        }],
        newIngredientName: '', newUnitCost: '', quantityValue: '', quantityUnit: 'g'
      }));
    }
  };

  const startEditing = (itemId) => {
    const itemToEdit = state.recipeItems.find(item => item.tempId === itemId);
    if (!itemToEdit) return;
    setState(prev => ({
      ...prev,
      newIngredientName: itemToEdit.name,
      newUnitCost: itemToEdit.unitCost,
      quantityValue: itemToEdit.quantityValue,
      quantityUnit: itemToEdit.quantityUnit,
      editingItemId: itemId
    }));
  };

  const updateQuantity = (itemId, delta) => {
    setState(prev => ({
      ...prev,
      recipeItems: prev.recipeItems.map(item => {
        if (item.tempId === itemId.toString()) {
          const newQuantity = Math.round((parseFloat(item.quantityValue) + delta) * 1000) / 1000; 
          return { ...item, quantityValue: Math.max(0, newQuantity) };
        }
        return item;
      }).filter(item => item.quantityValue > 0)
    }));
  };

  const removeItem = (itemId) => {
    setState(prev => {
      const newState = {
        ...prev,
        recipeItems: prev.recipeItems.filter(item => item.tempId !== itemId.toString())
      };
      if (prev.editingItemId === itemId) {
        newState.newIngredientName = '';
        newState.newUnitCost = '';
        newState.quantityValue = '';
        newState.quantityUnit = 'g';
        newState.editingItemId = null;
      }
      return newState;
    });
  };

  const handlePrintAndOpenNewWindow = () => {
    const costsLarge = calculateCostsForScenario(LARGE_OVERHEAD_RATE);
    const costsSmall = calculateCostsForScenario(SMALL_OVERHEAD_RATE);
    const costsFoodCourt = calculateCostsForScenario(FOODCOURT_OVERHEAD_RATE);
    const costsCloudKitchen = calculateCostsForScenario(CLOUD_KITCHEN_OVERHEAD_RATE); 
    const costsHomeChef = calculateCostsForScenario(HOME_CHEF_OVERHEAD_RATE); 
    
    const restaurantName = state.restaurantName || "RESTAURANT NAME MISSING";
    const address = state.address || "ADDRESS MISSING";
    const recipeName = state.recipeName || "Untitled Recipe";
    const categoryDisplay = state.category.startsWith('---') ? 'N/A' : state.category;
    const portionDisplay = state.portion.startsWith('---') ? 'N/A' : state.portion;
    
    let ingredientRowsHtml = '';
    if (state.recipeItems.length > 0) {
      state.recipeItems.forEach(item => {
        let ingredientName = item.name || 'Unknown Ingredient';
        let baseUnit = item.baseUnit || item.quantityUnit;
        let unitCost = parseFloat(item.unitCost) || 0; 
        const itemUnit = UNITS_MAP[item.quantityUnit];
        const baseQuantity = parseFloat(item.quantityValue) * (itemUnit ? itemUnit.multiplier : 1);
        let itemCost = unitCost * baseQuantity;

        ingredientRowsHtml += `
          <tr>
            <td>${ingredientName}</td>
            <td style="text-align: right;">${formatCurrency(unitCost)}/${baseUnit}</td>
            <td style="text-align: right;">${item.quantityValue} ${item.quantityUnit}</td>
            <td style="text-align: right; font-weight: 600; color: #800000;">${formatCurrency(itemCost)}</td>
          </tr>
        `;
      });
    } else {
       ingredientRowsHtml = '<tr><td colspan="4" style="text-align: center; font-style: italic; color: #6b7280;">No ingredients added to the recipe.</td></tr>';
    }
    
    const generatePrintCostHtml = (costs, context) => {
      const revenueShareHtmlPrint = costs.revenueShareRateUsed > 0 ? `
        <div class="cost-row" style="border-top: none;">
          <span class="cost-label" style="color: #800000;">5. Revenue Share</span>
          <span class="cost-value" style="color: #800000;">- ${formatCurrency(costs.revenueShareAmount)}</span>
        </div>
      ` : '';
      
      const isDeliveryOnly = costs.overheadRateUsed === CLOUD_KITCHEN_OVERHEAD_RATE || costs.overheadRateUsed === HOME_CHEF_OVERHEAD_RATE;
      const dineInHtmlPrint = isDeliveryOnly ? '' : `
        <div class="mrp-card-print mrp-dinein">
          <p class="mrp-label">MRP - Dine-in Sales Price</p>
          <p class="mrp-price" style="color: #1f2937;">${formatCurrency(costs.dineInMRP)}</p>
          <p class="mrp-label-small">Includes VAT</p>
        </div>
      `;

      return `
        <div style="border: 1px solid #ddd; padding: 15px; border-radius: 8px; margin-top: 20px; page-break-inside: avoid;">
          <h3 style="font-size: 18px; font-weight: 700; color: #0047AB; margin-bottom: 10px;">${context}</h3>
          <div class="summary-grid-print">
            <div style="border-right: 1px solid #eee; padding-right: 15px;">
              <h4 style="font-size: 16px; font-weight: 700; color: #4b5563; margin-bottom: 8px;">Production Costs Breakdown</h4>
              <div class="cost-row">
                <span class="cost-label">1. Raw Materials Cost</span>
                <span class="cost-value">${formatCurrency(costs.totalIngredientCost)}</span>
              </div>
              <div class="cost-row">
                <span class="cost-label">2. Overhead Cost</span>
                <span class="cost-value">+ ${formatCurrency(costs.overheadAmount)}</span>
              </div>
              <div class="cost-row">
                <span class="cost-label">3. Others Cost</span>
                <span class="cost-value">+ ${formatCurrency(costs.otherCostAmount)}</span>
              </div>
              <div class="cost-row total-cost-row" style="margin-top: 8px; border-top: 2px solid #0047AB; color: #800000;">
                <span class="cost-label">TOTAL PRODUCTION COST</span>
                <span class="cost-value">${formatCurrency(costs.totalProductionCost)}</span>
              </div>
              <div class="cost-row" style="border-top: none;">
                <span class="cost-label">4. Profit Margin</span>
                <span class="cost-value" style="color: #10b981;">+ ${formatCurrency(costs.profitAmount)}</span>
              </div>
              ${revenueShareHtmlPrint} 
            </div>
            <div style="padding-left: 15px;">
              <h4 style="font-size: 16px; font-weight: 700; color: #4b5563; margin-bottom: 8px;">Retail Prices</h4>
              ${dineInHtmlPrint}
              <div class="mrp-card-print mrp-delivery">
                <p class="mrp-label" style="color: #0047AB;">MRP - Home Delivery Price</p>
                <p class="mrp-price" style="color: #0047AB;">${formatCurrency(costs.homeDeliveryMRP)}</p>
                <p class="mrp-label-small">Includes VAT and Delivery Surcharge</p>
              </div>
              <div class="mrp-card-print mrp-foodpanda">
                <p class="mrp-label" style="color: #800000;">MRP - Third Party Delivery Apps Price</p>
                <p class="mrp-price" style="color: #800000;">${formatCurrency(costs.foodpandaMRP)}</p>
                <p class="mrp-label-small">Includes commission and VAT</p>
              </div>
            </div>
          </div>
        </div>
      `;
    }

    const printContent = `
      <!DOCTYPE html>
      <html>
      <head>
          <meta charset="UTF-8">
          <title>${recipeName}</title>
          <style>
              @page { size: A4; margin: 1cm; }
              @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&display=swap');
              body { font-family: 'Inter', sans-serif; margin: 0; padding: 25px; color: #333; font-size: 14px; }
              .report-container { max-width: 850px; margin: 0 auto; border: 1px solid #ddd; padding: 30px; box-shadow: 0 4px 10px rgba(0,0,0,0.05); }
              .header-title { text-align: center; color: #0047AB; font-size: 32px; font-weight: 800; border-bottom: 4px solid #0047AB; padding-bottom: 10px; margin-bottom: 20px; }
              .metadata { margin-bottom: 20px; font-size: 16px; font-weight: 600; color: #4b5563; border-bottom: 1px solid #eee; padding-bottom: 10px; }
              .metadata-row { display: flex; justify-content: space-between; margin-top: 5px; }
              .restaurant-info { text-align: center; margin-bottom: 15px; color: #800000; }
              .restaurant-info .name { font-size: 24px; font-weight: 800; }
              .restaurant-info .address { font-size: 14px; font-weight: 400; color: #4b5563; }
              .recipe-details { font-size: 18px; font-weight: 700; color: #800000; margin-top: 10px; }
              .section-title { font-size: 20px; font-weight: 700; color: #1f2937; margin-top: 25px; margin-bottom: 15px; border-bottom: 2px solid #f3f4f6; padding-bottom: 5px; }
              table { width: 100%; border-collapse: collapse; margin-top: 10px; }
              th, td { border: 1px solid #e5e7eb; padding: 10px; text-align: left; font-size: 13px; }
              th { background-color: #f3f4f6; font-weight: 700; color: #1f2937; }
              tfoot td { font-weight: 800; background-color: #d1fae5; color: #065f46; font-size: 14px; }
              .summary-grid-print { display: grid; grid-template-columns: repeat(2, 1fr); gap: 15px; }
              .cost-row { display: flex; justify-content: space-between; padding: 4px 0; border-top: 1px dashed #e5e7eb; }
              .cost-row:first-child { border-top: none; }
              .cost-label { font-weight: 600; color: #4b5563; }
              .cost-value { font-weight: 700; }
              .total-cost-row { font-size: 16px; font-weight: 800; color: #0047AB; padding: 8px 0; }
              .mrp-card-print { padding: 10px; border-radius: 6px; text-align: center; margin-bottom: 8px; }
              .mrp-dinein { background-color: #f3f4f6; border-left: 4px solid #1f2937; }
              .mrp-delivery { background-color: #e0f2fe; border-left: 4px solid #0047AB; }
              .mrp-foodpanda { background-color: #fee2e2; border-left: 4px solid #800000; }
              .mrp-price { font-size: 24px; font-weight: 900; margin-top: 4px; }
              .mrp-label, .mrp-label-small { font-size: 11px; color: #6b7280; font-weight: 600; }
              .print-button-container { text-align: center; margin-top: 30px; padding: 15px; background-color: #f0fdf4; border-radius: 10px; }
              .print-now-button { background-color: #10b981; color: white; padding: 12px 25px; border: none; border-radius: 8px; cursor: pointer; font-size: 18px; font-weight: bold; transition: background-color 0.3s; }
              .print-now-button:hover { background-color: #059669; }
              @media print {
                  .print-button-container { display: none; }
                  body { padding: 0; }
                  .report-container { border: none; box-shadow: none; padding: 0; }
              }
          </style>
      </head>
      <body>
          <div class="print-button-container">
              <button class="print-now-button" onclick="window.print()">Click to Print or Save as PDF</button>
              <p style="margin-top: 10px; font-size: 12px; color: #374151;">(In the print dialog, select 'Save as PDF' to download the Recipe Costing and Pricing Sheet.)</p>
          </div>
          <div class="report-container">
              <h1 class="header-title">BD Recipe Costing Report</h1>
              <div class="restaurant-info">
                  <p class="name">${restaurantName}</p>
                  <p class="address">${address}</p>
              </div>
              <div class="metadata">
                  <div class="metadata-row">
                      <span class="recipe-details">${recipeName}</span>
                      <span>Category: ${categoryDisplay}</span>
                      <span>Portion: ${portionDisplay}</span>
                  </div>
              </div>
              <div class="section-title">Ingredients Breakdown</div>
              <table>
                  <thead>
                      <tr>
                          <th>Ingredient</th>
                          <th style="text-align: right;">Base Cost</th>
                          <th style="text-align: right;">Usage</th>
                          <th style="text-align: right;">Total Ingredient Cost (৳)</th>
                      </tr>
                  </thead>
                  <tbody>${ingredientRowsHtml}</tbody>
                  <tfoot>
                      <tr>
                          <td colspan="3" style="text-align: left;">Total Raw Materials Cost</td>
                          <td style="text-align: right;">${formatCurrency(costsLarge.totalIngredientCost)}</td>
                      </tr>
                  </tfoot>
              </table>
              <div class="section-title">Pricing Scenarios</div>
              ${generatePrintCostHtml(costsLarge, "For Casual Restaurant/Cafe (Large)")}
              ${generatePrintCostHtml(costsSmall, "For Casual Restaurant/Cafe (Small to Medium)")}
              ${generatePrintCostHtml(costsFoodCourt, "For Food Court Shop")}
              ${generatePrintCostHtml(costsCloudKitchen, "For Cloud Kitchen")}
              ${generatePrintCostHtml(costsHomeChef, "For Home Chef Kitchen")}
          </div>
      </body>
      </html>
    `;

    const printWindow = window.open('', '_blank');
    if (printWindow) {
      printWindow.document.write(printContent);
      printWindow.document.close();
      printWindow.focus();
    }
  };

  const ScenarioCard = ({ title, subtitle, costs }) => {
    const isDeliveryOnly = costs.overheadRateUsed === CLOUD_KITCHEN_OVERHEAD_RATE || costs.overheadRateUsed === HOME_CHEF_OVERHEAD_RATE;
    return (
      <div className="card bg-[#F8F8F8] p-6 rounded-xl border-2 border-[#800000] mb-8">
        <h2 className="text-2xl font-bold text-gray-800 mb-6 flex items-center">
          <svg className="w-6 h-6 mr-2 text-[#800000]" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M12 10V8"/><path d="M14 10h-4"/><path d="M12 10a2 2 0 0 0-2 2c0 1.1.9 2 2 2h4"/></svg>
          {title}
        </h2>
        <p className="text-sm font-medium text-[#800000] mb-6">{subtitle}</p>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:col-span-4 gap-6">
          <div className="col-span-1 md:col-span-2 lg:col-span-1 border-r pr-6 border-[#800000]">
            <h3 className="text-xl font-bold text-gray-800 mb-4">Production Costs</h3>
            <dl className="space-y-3">
              <div className="flex justify-between"><dt className="text-gray-700">1. Total Cost of Raw Materials</dt><dd className="font-medium text-gray-900">{formatCurrency(costs.totalIngredientCost)}</dd></div>
              <div className="flex justify-between"><dt className="text-gray-700">2. Overhead Cost</dt><dd className="font-medium text-gray-900"> + {formatCurrency(costs.overheadAmount)}</dd></div>
              <div className="flex justify-between"><dt className="text-gray-700">3. Others Cost</dt><dd className="font-medium text-gray-900"> + {formatCurrency(costs.otherCostAmount)}</dd></div>
              <div className="flex justify-between pt-3 border-t-2 border-dashed border-[#800000]"><dt className="text-lg font-extrabold text-[#0047AB]">Total Production Cost</dt><dd className="text-lg font-extrabold text-[#0047AB]">{formatCurrency(costs.totalProductionCost)}</dd></div>
              <div className="flex justify-between"><dt className="text-gray-700">4. Profit Margin</dt><dd className="font-medium text-green-700"> + {formatCurrency(costs.profitAmount)}</dd></div>
              {costs.revenueShareRateUsed > 0 && (
                <div className="flex justify-between"><dt className="text-gray-700">5. Revenue Share</dt><dd className="font-medium text-red-700"> - {formatCurrency(costs.revenueShareAmount)}</dd></div>
              )}
            </dl>
          </div>
          <div className="col-span-1 md:col-span-2 lg:col-span-1">
            <h3 className="text-xl font-bold text-gray-800 mb-4">Maximum Retail Prices</h3>
            <div className={`grid ${isDeliveryOnly ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1 sm:grid-cols-3'} gap-4`}>
              {!isDeliveryOnly && (
                <div className="bg-gray-200 p-4 rounded-lg border-l-4 border-gray-800">
                  <p className="text-sm font-medium text-gray-800">MRP - Dine-in Sales Price</p>
                  <p className="text-3xl font-extrabold text-gray-900 mt-1">{formatCurrency(costs.dineInMRP)}</p>
                  <p className="text-xs text-gray-600">Includes VAT</p>
                </div>
              )}
              <div className="bg-blue-100 p-4 rounded-lg border-l-4 border-[#0047AB]">
                <p className="text-sm font-medium text-[#0047AB]">MRP - Home Delivery Price</p>
                <p className="text-3xl font-extrabold text-[#0047AB] mt-1">{formatCurrency(costs.homeDeliveryMRP)}</p>
                <p className="text-xs text-gray-600">Includes VAT and Surcharge</p>
              </div>
              <div className="bg-red-100 p-4 rounded-lg border-l-4 border-[#800000]">
                <p className="text-sm font-medium text-[#800000]">MRP - Delivery Apps Price</p>
                <p className="text-3xl font-extrabold text-[#800000] mt-1">{formatCurrency(costs.foodpandaMRP)}</p>
                <p className="text-xs text-gray-600">Includes commission and VAT</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  };

  const isAddDisabled = state.newIngredientName.trim() === '' || (parseFloat(state.newUnitCost) || 0) <= 0 || (parseFloat(state.quantityValue) || 0) <= 0;

  return (
    <div className="max-w-6xl mx-auto p-4 md:p-8 bg-[#F8F8F8] min-h-screen">
      <style>{`
        .card { box-shadow: 0 5px 15px -3px rgba(0, 0, 0, 0.05), 0 2px 4px -2px rgba(0, 0, 0, 0.02); }
        @media print {
          .no-print { display: none !important; }
          .print-full { grid-column: span 1 / span 1 !important; }
          .print-metadata { page-break-after: avoid; }
          .card { border: 1px solid #ccc !important; box-shadow: none !important; }
        }
      `}</style>
      
      <header className="text-center mb-10 no-print">
        <div className="bg-[#0047AB] p-4 md:p-6 rounded-xl shadow-lg">
          <h1 className="text-4xl font-extrabold text-[#FFD700] mb-2">BD Recipe Costing & Pricing</h1>
          <p className="text-blue-200">Cost and Pricing based on current resources in the Bangladesh restaurant industry.</p>
        </div>
      </header>

      <div className="card bg-blue-50 p-6 rounded-xl border border-[#0047AB] mb-8 no-print">
        <h2 className="text-xl font-bold text-[#0047AB] mb-3 flex items-center">
          <svg className="w-5 h-5 mr-2 text-[#0047AB]" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14.5 10c-.8 0-1.5.7-1.5 1.5v3c0 .8.7 1.5 1.5 1.5h1.5c.8 0 1.5-.7 1.5-1.5v-3c0-.8-.7-1.5-1.5-1.5z"/><path d="M9.5 10c-.8 0-1.5.7-1.5 1.5v3c0 .8.7 1.5 1.5 1.5h1.5c.8 0 1.5-.7 1.5-1.5v-3c0-.8-.7-1.5-1.5-1.5z"/><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
          Guide: Recipe Setup & Pricing
        </h2>
        <p className="text-gray-700 leading-relaxed text-[16px]">
          To get started, first provide your <strong>Restaurant Name</strong> and <strong>Address</strong>. Next, define your recipe by setting its <strong>Name</strong>, <strong>Category</strong>, and <strong>Number of Portions</strong>. You must then add each ingredient <strong>step-by-step</strong>, detailing the <strong>Ingredient Name</strong>, <strong>Amount Used</strong>, <strong>Base Unit</strong> (e.g., gram, ml, piece), and the <strong>Cost for that Base Unit</strong>. The system will <strong>automatically generate pricing</strong> based on these costs, though you can set the final <strong>Maximum Retail Price (MRP)</strong>. Ingredients can be managed using the <strong>Increase</strong>, <strong>Decrease</strong>, <strong>Edit</strong>, and <strong>Remove</strong> buttons. If using the same retail prices for all channels (<strong>Dine-in</strong>, <strong>Home Delivery</strong>, third-party apps: example - foodpanda), remember that the <strong>commission percentage</strong> will reduce your calculated profit margin. You can add separate <strong>delivery/transportation charges</strong> in your billing system based on distance.
        </p>
      </div>

      <div id="metadata-input-area" className="no-print card bg-white p-6 rounded-xl border border-[#0047AB] mb-8 print-metadata">
        <h2 className="text-2xl font-bold text-gray-800 mb-2">Recipe Details (Required Input)</h2>
        <p className="text-xs text-gray-500 italic mb-4">Please input your restaurant, recipe details, and portion size.</p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1 flex items-center">
              <svg className="w-4 h-4 mr-2 text-[#800000]" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h12.5L22 7.5z"/><path d="M10 10l6 6M16 10l-6 6"/></svg>
              Restaurant Name
            </label>
            <input type="text" placeholder="e.g., The Spice Garden" className="block w-full rounded-lg border border-gray-300 p-3 focus:border-[#800000] focus:ring-[#800000] sm:text-sm shadow-sm" value={state.restaurantName} onChange={(e) => handleInputChange('restaurantName', e.target.value)} />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1 flex items-center">
              <svg className="w-4 h-4 mr-2 text-[#800000]" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 21.7c-3.7 0-6.7-3-6.7-6.7S12 3 12 3s6.7 5.3 6.7 11.9c0 3.7-3 6.7-6.7 6.7z"/><circle cx="12" cy="12" r="2"/></svg>
              Address
            </label>
            <input type="text" placeholder="e.g., Gulshan-1, Dhaka" className="block w-full rounded-lg border border-gray-300 p-3 focus:border-[#800000] focus:ring-[#800000] sm:text-sm shadow-sm" value={state.address} onChange={(e) => handleInputChange('address', e.target.value)} />
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-700 mb-1 flex items-center">
              <svg className="w-4 h-4 mr-2 text-[#0047AB]" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M10 15h4M10 11h4M17.5 17c.6 0 1-.4 1-1V5c0-.6-.4-1-1-1H6.5c-.6 0-1 .4-1 1v11c0 .6.4 1 1 1H10c.5 0 1-.5 1-1s-.5-1-1-1H6.5c-.3 0-.5-.2-.5-.5s.2-.5.5-.5H14c.6 0 1-.4 1-1V9c0-.6-.4-1-1-1H6.5c-.6 0-1 .4-1 1v2c0 .6.4 1 1 1H14c.5 0 1-.5 1-1s-.5-1-1-1H6.5c-.3 0-.5-.2-.5-.5s.2-.5.5-.5H10.5M10 19v-2M14 19v-2"/></svg>
              Name of Recipe
            </label>
            <input type="text" placeholder="e.g., Spicy Chicken Curry" className="block w-full rounded-lg border border-gray-300 p-3 focus:border-[#800000] focus:ring-[#800000] sm:text-sm shadow-sm" value={state.recipeName} onChange={(e) => handleInputChange('recipeName', e.target.value)} />
          </div>
          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-700 mb-1 flex items-center">
              <svg className="w-4 h-4 mr-2 text-[#0047AB]" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></svg>
              Category
            </label>
            <select className="block w-full rounded-lg border border-gray-300 p-3 focus:border-[#800000] focus:ring-[#800000] sm:text-sm shadow-sm bg-white" value={state.category} onChange={(e) => handleInputChange('category', e.target.value)}>
              {CATEGORY_OPTIONS.map(opt => <option key={opt} value={opt} disabled={opt.startsWith('---')}>{opt}</option>)}
            </select>
          </div>
          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-700 mb-1 flex items-center">
              <svg className="w-4 h-4 mr-2 text-[#0047AB]" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 11l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 22V12h6v10"/></svg>
              Portion (Servings)
            </label>
            <select className="block w-full rounded-lg border border-gray-300 p-3 focus:border-[#800000] focus:ring-[#800000] sm:text-sm shadow-sm bg-white" value={state.portion} onChange={(e) => handleInputChange('portion', e.target.value)}>
              {PORTION_OPTIONS.map(opt => <option key={opt} value={opt} disabled={opt.startsWith('---')}>{opt}</option>)}
            </select>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-8">
        <div className="col-span-1 print-full">
          <div className="card bg-white p-6 rounded-xl border-4 border-[#800000] mb-8 no-print">
            <h2 className="text-2xl font-bold text-[#800000] mb-2">{state.editingItemId ? "Edit Recipe Ingredient (Saving Changes)" : "Add Recipe Ingredient (User Input Area)"}</h2>
            <p className="text-xs text-gray-500 italic mb-4">Enter the ingredient name, its cost per **base unit** (g, ml, or pc), and the quantity used in your recipe.</p>
            <div className="flex flex-col md:flex-row gap-4">
              <input type="text" className="flex-grow p-3 border border-gray-300 rounded-lg focus:ring-[#800000] focus:border-[#800000]" placeholder="Ingredient Name (e.g., Fresh Basil)" value={state.newIngredientName} onChange={(e) => handleInputChange('newIngredientName', e.target.value)} />
              <input type="number" className="w-full md:w-32 p-3 border border-gray-300 rounded-lg text-center focus:ring-[#800000] focus:border-[#800000] font-medium" placeholder="Unit Cost (৳)" min="0.001" step="0.001" value={state.newUnitCost} onChange={(e) => handleInputChange('newUnitCost', e.target.value)} />
              <input type="number" className="w-full md:w-28 p-3 border border-gray-300 rounded-lg text-center focus:ring-[#800000] focus:border-[#800000] font-medium" placeholder="Usage Value" min="0.001" step="0.001" value={state.quantityValue} onChange={(e) => handleInputChange('quantityValue', e.target.value)} />
              <select className="w-full md:w-36 p-3 border border-gray-300 rounded-lg focus:ring-[#800000] focus:border-[#800000] disabled:bg-gray-200 disabled:text-gray-600" value={state.quantityUnit} onChange={(e) => handleInputChange('quantityUnit', e.target.value)}>
                {UNITS_OPTIONS.map(unit => <option key={unit.value} value={unit.value}>{unit.label}</option>)}
              </select>
              <button 
                onClick={handleSaveItemOrAdd} 
                disabled={isAddDisabled}
                className={`p-3 text-white rounded-lg font-semibold transition duration-150 disabled:opacity-50 ${state.editingItemId ? 'bg-green-600 hover:bg-green-700' : 'bg-[#800000] hover:bg-red-800'}`}
              >
                {state.editingItemId ? "Save Changes" : "Add to Recipe"}
              </button>
            </div>
          </div>

          <div className="card bg-gray-100 p-4 rounded-xl mb-4 hidden print-metadata">
            <p className="text-sm font-semibold text-[#800000]">{state.restaurantName || "Restaurant Name Missing"}</p>
            <p className="text-xs text-gray-500">{state.address || "Address Missing"}</p>
            <p className="font-semibold text-lg text-[#800000] mt-2">{state.recipeName || "Untitled Recipe"}</p>
            <p className="text-sm text-gray-700">Category: {state.category.startsWith('---') ? 'N/A' : state.category} | Portion: {getCurrentPortion()} Serving(s)</p>
          </div>

          <div className="card bg-white p-6 rounded-xl border border-gray-300">
            <h2 className="text-2xl font-bold text-gray-800 mb-4">Current Recipe Ingredients</h2>
            <ul className="space-y-3">
              {state.recipeItems.length === 0 ? (
                <p className="text-gray-500 italic p-3 text-center">Your recipe list is currently empty. Add your first ingredient above.</p>
              ) : (
                state.recipeItems.map(item => {
                  let itemCost = 0;
                  let baseCostPerUnitDisplay = `(Base Cost: ৳ 0.00/${item.baseUnit || item.quantityUnit})`;
                  if ((parseFloat(item.unitCost) || 0) > 0) {
                      const itemUnit = UNITS_MAP[item.quantityUnit];
                      itemCost = parseFloat(item.unitCost) * (parseFloat(item.quantityValue) * (itemUnit ? itemUnit.multiplier : 1));
                      baseCostPerUnitDisplay = `(Base Cost: ${formatCurrency(parseFloat(item.unitCost))}/${item.baseUnit || item.quantityUnit})`;
                  }
                  const isEditing = state.editingItemId === item.tempId;

                  return (
                    <li key={item.tempId} className={`flex flex-wrap items-center justify-between p-3 border-b last:border-b-0 ${isEditing ? 'bg-yellow-100 border-yellow-500 border-2' : ''}`}>
                      <div className="flex-grow min-w-[50%]">
                        <p className="font-medium text-gray-900">{item.name || 'Unknown Ingredient'} {isEditing && <span className="text-xs font-bold text-yellow-700">(Editing)</span>}</p>
                        <p className="text-sm text-gray-600">Usage: {item.quantityValue} {item.quantityUnit}. {baseCostPerUnitDisplay}</p>
                      </div>
                      <div className="flex items-center gap-3 mt-2 md:mt-0">
                        <span className="text-lg font-bold text-[#800000] w-20 text-right">{formatCurrency(itemCost)}</span>
                        <div className="no-print flex items-start gap-2 md:gap-3">
                          <div className="flex flex-col items-center">
                            <button onClick={() => updateQuantity(item.tempId, -0.1)} disabled={!!state.editingItemId} className="text-red-600 hover:text-red-800 p-1 rounded-full bg-red-100 transition"><svg className="w-5 h-5" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><path d="M8 12h8"/></svg></button>
                            <span className="text-[10px] text-gray-600 font-medium mt-1">Decrease</span>
                          </div>
                          <div className="flex flex-col items-center">
                            <button onClick={() => updateQuantity(item.tempId, 0.1)} disabled={!!state.editingItemId} className="text-green-600 hover:text-green-800 p-1 rounded-full bg-green-100 transition"><svg className="w-5 h-5" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 8v8"/><path d="M8 12h8"/></svg></button>
                            <span className="text-[10px] text-gray-600 font-medium mt-1">Increase</span>
                          </div>
                          <div className="flex flex-col items-center">
                            <button onClick={() => startEditing(item.tempId)} disabled={!!state.editingItemId} className="text-[#0047AB] hover:text-blue-800 p-1 rounded-full bg-blue-100 transition"><svg className="w-5 h-5" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4z"/></svg></button>
                            <span className="text-[10px] text-gray-600 font-medium mt-1">Edit</span>
                          </div>
                          <div className="flex flex-col items-center">
                            <button onClick={() => removeItem(item.tempId)} disabled={!!state.editingItemId} className="text-red-600 hover:text-red-800 p-1 rounded-full bg-red-100 transition"><svg className="w-5 h-5" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg></button>
                            <span className="text-[10px] text-gray-600 font-medium mt-1">Remove</span>
                          </div>
                        </div>
                      </div>
                    </li>
                  );
                })
              )}
            </ul>
          </div>
        </div>
      </div>

      <div className="mt-8">
        <div className="hidden md:block mb-6 print-metadata">
          <p className="text-xs font-semibold text-[#800000]">{state.restaurantName || "Restaurant Name Missing"}</p>
          <p className="text-xs text-gray-500 mb-2">{state.address || "Address Missing"}</p>
          <h2 className="text-3xl font-extrabold text-[#800000]">{state.recipeName || "Untitled Recipe"}</h2>
          <p className="text-md text-gray-700">Category: {state.category.startsWith('---') ? 'N/A' : state.category} | Portion: {getCurrentPortion()} Serving(s)</p>
          <hr className="mt-2" />
        </div>

        <ScenarioCard title="Final Pricing Analysis" subtitle="For Casual Restaurant/Cafe (Large)" costs={calculateCostsForScenario(LARGE_OVERHEAD_RATE)} />
        <ScenarioCard title="Final Pricing Analysis" subtitle="For Casual Restaurant/Cafe (Small to Medium)" costs={calculateCostsForScenario(SMALL_OVERHEAD_RATE)} />
        <ScenarioCard title="Final Pricing Analysis for Food Court Shop" subtitle="For Food Court Shop" costs={calculateCostsForScenario(FOODCOURT_OVERHEAD_RATE)} />
        <ScenarioCard title="Final Pricing Analysis for Cloud Kitchen" subtitle="For Cloud Kitchen" costs={calculateCostsForScenario(CLOUD_KITCHEN_OVERHEAD_RATE)} />
        <ScenarioCard title="Final Pricing Analysis for Home Chef Kitchen" subtitle="For Home Chef Kitchen" costs={calculateCostsForScenario(HOME_CHEF_OVERHEAD_RATE)} />
      </div>

      <div className="mt-8 mb-12 no-print">
        <button onClick={handlePrintAndOpenNewWindow} className="w-full md:w-auto flex items-center justify-center mx-auto p-4 bg-[#0047AB] text-white rounded-lg font-extrabold text-lg hover:bg-blue-800 transition duration-150 shadow-xl">
          <svg className="w-6 h-6 mr-2" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect width="12" height="8" x="6" y="14"/></svg>
          Print / Download PDF Report
        </button>
      </div>
    </div>
  );
};


// --- UI Component: Why Precision Costing (From why Precision Costing.html) ---
const WhyPage = ({ setActiveTab }) => (
  <div className="bg-white py-8 px-4 sm:px-6">
    <div className="max-w-3xl mx-auto border border-gray-200 rounded-lg shadow-lg overflow-hidden bg-white">
      <div className="p-8">
        <div className="bg-[#0047AB] p-6 rounded-md mb-8 text-center shadow-md">
          <h1 className="text-[#FFD700] text-2xl md:text-3xl font-black tracking-widest uppercase leading-tight">
            STOP GUESSING.<br/>START PROFITING.
          </h1>
        </div>
        <h2 className="text-gray-800 text-center text-xl font-bold border-b-2 border-[#FFD700] pb-5 mb-8">
          Why BD Restaurant Leaders Choose Precision Costing.
        </h2>
        <div className="space-y-6 text-gray-700 leading-relaxed text-lg">
          <p>
            Attention Restaurant Owners, Directors, and Cost Controllers across Bangladesh! Whether you operate in the high-stakes markets of Dhaka—from Gulshan, Banani, Dhanmondi, Baily Road, Mirpur, Uttara, and Khilgaon—or lead the culinary scene in Chittagong and Sylhet, your profit margin is the true indicator of success.
          </p>
          <p className="font-bold">
            The <span className="text-[#0047AB]">BD Recipe Costing & Pricing</span> web app is the dedicated solution you need, built specifically around current resource costs in Bangladesh.
          </p>
          <p>
            Why settle for a "good feeling" about your menu prices? In Bangladesh, commodity prices can shift weekly. Tracking every ingredient's <span className="font-bold">Cost for that Base Unit</span> and factoring in precise <span className="font-bold">Number of Portions</span> gives you an <span className="text-[#A50000] font-bold">unbreakable defense</span> against inflation.
          </p>
          <h3 className="text-[#0047AB] font-bold uppercase pt-4">Gain Dynamic Control Over Every Taka:</h3>
          <ul className="space-y-3">
            <li className="flex items-start">
              <span className="text-[#A50000] font-bold mr-2">✓</span>
              <span><span className="font-semibold">Step-by-Step Costing:</span> Track costs down to the gram, ml, or piece.</span>
            </li>
            <li className="flex items-start">
              <span className="text-[#A50000] font-bold mr-2">✓</span>
              <span><span className="font-semibold">Automated Pricing:</span> Instantly generate prices based on actual costs.</span>
            </li>
            <li className="flex items-start">
              <span className="text-[#A50000] font-bold mr-2">✓</span>
              <span><span className="font-semibold">Channel-Wise Profit View:</span> See how third-party commissions (like foodpanda) impact your bottom line.</span>
            </li>
          </ul>
          <p className="text-[#A50000] text-xl italic font-bold text-center pt-6">
            The time for guesswork is over. Secure your future.
          </p>
          <div className="text-center pt-6">
            <button 
              onClick={() => setActiveTab('costing')}
              className="bg-[#FFD700] text-[#0047AB] px-8 py-4 rounded-lg font-black text-xl shadow-[0_4px_0_#0047AB] hover:translate-y-0.5 active:shadow-none transition-all uppercase"
            >
              START COSTING NOW
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
);

// --- UI Component: Privacy Policy (From privacy policy.html) ---
const PrivacyPage = () => (
  <div className="bg-gray-50 py-8 px-4">
    <div className="max-w-4xl mx-auto bg-white shadow-xl rounded-xl p-6 md:p-10 border border-gray-100">
      <h1 className="text-3xl sm:text-4xl font-extrabold text-indigo-700 mb-2">
        Privacy Policy for BD Recipe Costing & Pricing
      </h1>
      <p className="text-sm text-gray-500 mb-8 font-bold">Effective Date: November 6, 2025</p>
      
      <div className="prose prose-indigo max-w-none text-gray-700">
        <section className="mb-8">
          <h2 className="text-2xl font-bold text-gray-800 border-b pb-2 mb-4">1. User-Input Data and Storage</h2>
          <p className="mb-4">The primary function of the Service is to allow you to input, cost, and price your recipes. We maintain a principle of minimal data collection.</p>
          <div className="overflow-x-auto rounded-lg border border-gray-200 mt-4">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-indigo-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-indigo-700 uppercase">Platform</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-indigo-700 uppercase">Storage</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-indigo-700 uppercase">Transfer</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                <tr>
                  <td className="px-6 py-4 text-sm font-medium">Web/Mobile App</td>
                  <td className="px-6 py-4 text-sm">Stored <span className="font-bold">locally</span> on your device/browser.</td>
                  <td className="px-6 py-4 text-sm text-green-600 font-bold">Not transmitted to our servers.</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="mt-4 p-3 bg-yellow-50 rounded-lg border border-yellow-200 text-sm italic">
            <strong>Note:</strong> We do not have access to your specific recipes, costs, or pricing information.
          </p>
        </section>

        <section className="mb-8">
          <h2 className="text-2xl font-bold text-gray-800 border-b pb-2 mb-4">2. Usage Data and Analytics</h2>
          <p>We may collect non-personally identifiable usage data (crash reports, interaction data) to improve stability via services like Google Analytics or Firebase.</p>
        </section>

        <section className="mb-8">
          <h2 className="text-2xl font-bold text-gray-800 border-b pb-2 mb-4">6. Contact Us</h2>
          <p className="mb-4">Questions regarding this policy?</p>
          <a href="mailto:info.kitchencatalyst@gmail.com" className="block">
            <div className="bg-indigo-50 p-4 rounded-lg font-mono text-indigo-700 text-center text-xl hover:bg-indigo-100 transition-colors">
              info.kitchencatalyst@gmail.com
            </div>
          </a>
        </section>
        
        <p className="text-center text-sm text-gray-500 mt-10 pt-4 border-t border-gray-200">
          Copyright © 2024 Powered by Kitchen Catalyst
        </p>
      </div>
    </div>
  </div>
);

// --- UI Component: Contact Us (From contact.html) ---
const ContactPage = () => (
  <div className="min-h-[80vh] flex items-center justify-center bg-gray-50 p-4">
    <div className="max-w-xl w-full bg-white shadow-xl rounded-xl p-8 md:p-12 border border-gray-100 text-center">
      <h1 className="text-3xl sm:text-4xl font-extrabold text-indigo-700 mb-4">Get in Touch</h1>
      <p className="text-gray-600 mb-8">
        We're here to help! For all inquiries, bugs, or feedback regarding BD Recipe Costing & Pricing, please contact us at the email address below.
      </p>
      <a href="mailto:info.kitchencatalyst@gmail.com" className="block group">
        <div className="bg-indigo-50 p-8 rounded-xl border-2 border-indigo-200 shadow-lg transition-all group-hover:bg-indigo-100 group-hover:border-indigo-500 group-hover:scale-[1.02]">
          <p className="text-xs font-semibold uppercase text-indigo-500 mb-2 tracking-wider">Our Support Email</p>
          <p className="font-mono text-indigo-700 text-xl md:text-2xl font-bold break-words">
            info.kitchencatalyst@gmail.com
          </p>
        </div>
      </a>
    </div>
  </div>
);


const App = () => {
  const [activeTab, setActiveTab] = useState('costing');
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  return (
    <div className="min-h-screen bg-gray-50 font-sans text-gray-900">
      {/* Navigation */}
      <nav className="bg-white border-b border-gray-200 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16 items-center">
            <div className="flex items-center gap-2 cursor-pointer" onClick={() => setActiveTab('costing')}>
              <div className="bg-[#0047AB] p-2 rounded-lg">
                <Calculator className="w-6 h-6 text-[#FFD700]" />
              </div>
              <span className="text-xl font-black tracking-tight text-gray-900 hidden sm:block">
                BD COSTING <span className="text-[#0047AB]">&</span> PRICING
              </span>
            </div>

            {/* Desktop Nav */}
            <div className="hidden md:flex items-center space-x-1">
              {[
                { id: 'why', label: 'Why Precision?', icon: Info },
                { id: 'costing', label: 'Costing App', icon: Calculator },
                { id: 'privacy', label: 'Privacy', icon: ShieldCheck },
                { id: 'contact', label: 'Contact', icon: Mail },
              ].map((item) => (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`flex items-center gap-2 px-4 py-2 rounded-full text-sm font-bold transition-all ${
                    activeTab === item.id 
                    ? 'bg-blue-50 text-[#0047AB]' 
                    : 'text-gray-500 hover:bg-gray-50 hover:text-gray-900'
                  }`}
                >
                  <item.icon className="w-4 h-4" />
                  {item.label}
                </button>
              ))}
            </div>

            {/* Mobile Menu Button */}
            <div className="md:hidden">
              <button 
                onClick={() => setIsMenuOpen(!isMenuOpen)}
                className="p-2 rounded-lg text-gray-600 hover:bg-gray-100"
              >
                {isMenuOpen ? <X /> : <Menu />}
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Nav */}
        {isMenuOpen && (
          <div className="md:hidden bg-white border-t border-gray-100 py-2 px-4 space-y-1 shadow-lg">
            {[
               { id: 'why', label: 'Why Precision?', icon: Info },
               { id: 'costing', label: 'Costing App', icon: Calculator },
               { id: 'privacy', label: 'Privacy', icon: ShieldCheck },
               { id: 'contact', label: 'Contact', icon: Mail },
            ].map((item) => (
              <button
                key={item.id}
                onClick={() => {
                  setActiveTab(item.id);
                  setIsMenuOpen(false);
                }}
                className={`flex items-center gap-3 w-full px-4 py-3 rounded-xl text-left font-bold ${
                  activeTab === item.id ? 'bg-blue-50 text-[#0047AB]' : 'text-gray-600'
                }`}
              >
                <item.icon className="w-5 h-5" />
                {item.label}
              </button>
            ))}
          </div>
        )}
      </nav>

      {/* Main Content Area */}
      <main className="animate-in fade-in duration-500">
        {activeTab === 'why' && <WhyPage setActiveTab={setActiveTab} />}
        {activeTab === 'costing' && <CostingPage />}
        {activeTab === 'privacy' && <PrivacyPage />}
        {activeTab === 'contact' && <ContactPage />}
      </main>

      {/* Simplified Footer */}
      <footer className="bg-white border-t border-gray-200 py-10 mt-12">
        <div className="max-w-7xl mx-auto px-4 text-center">
          <p className="text-gray-400 text-sm font-medium">
            Copyright © 2024 BD Recipe Costing. Powered by <span className="text-[#0047AB] font-bold">Kitchen Catalyst</span>
          </p>
          <div className="flex justify-center gap-6 mt-4">
            <button onClick={() => setActiveTab('privacy')} className="text-xs text-gray-400 hover:text-[#0047AB]">Privacy Policy</button>
            <button onClick={() => setActiveTab('contact')} className="text-xs text-gray-400 hover:text-[#0047AB]">Contact Us</button>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default App;
