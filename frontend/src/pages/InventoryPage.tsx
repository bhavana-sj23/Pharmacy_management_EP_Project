import React, { useState, useEffect } from 'react';
import {
  Search,
  Plus,
  Package,
  Filter,
  X
} from 'lucide-react';
import { inventoryApi } from '../services/api';
import type { Product, Category } from '../types';

export const InventoryPage: React.FC = () => {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [filterType, setFilterType] = useState<'all' | 'medicine' | 'general'>('all');
  const [showAddModal, setShowAddModal] = useState<boolean>(false);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);

  // New product form state
  const [formName, setFormName] = useState('');
  const [formGeneric, setFormGeneric] = useState('');
  const [formCategory, setFormCategory] = useState('');
  const [formIsMedicine, setFormIsMedicine] = useState(true);
  const [formSchedule, setFormSchedule] = useState('');
  const [formStrength, setFormStrength] = useState('');
  const [formForm, setFormForm] = useState('Tablet');
  const [formManufacturer, setFormManufacturer] = useState('');
  const [formBarcode, setFormBarcode] = useState('');
  const [formHsn, setFormHsn] = useState('300490');
  const [formGstRate, setFormGstRate] = useState('12.00');
  const [formMrp, setFormMrp] = useState('');
  const [formPurchaseRate, setFormPurchaseRate] = useState('');
  const [formUnit, setFormUnit] = useState('Strip');
  const [formReorderLevel, setFormReorderLevel] = useState('10');
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const fetchProducts = async () => {
    try {
      setLoading(true);
      const is_med = filterType === 'all' ? undefined : filterType === 'medicine';
      const res = await inventoryApi.listProducts({
        query: searchQuery,
        is_medicine: is_med,
        per_page: 50,
      });
      setProducts(res.items);
    } catch (err) {
      console.error('Failed to fetch products', err);
    } finally {
      setLoading(false);
    }
  };

  const handleOpenProductModal = async (p: Product) => {
    setSelectedProduct(p);
    try {
      const res = await inventoryApi.getProduct(p.id);
      if (res?.product) {
        setSelectedProduct(res.product);
      }
    } catch (err) {
      console.error('Failed to fetch detailed batch stock for product', err);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchProducts();
    }, 250);
    return () => clearTimeout(timer);
  }, [searchQuery, filterType]);

  useEffect(() => {
    inventoryApi.listCategories().then((res) => setCategories(res.categories)).catch(console.error);
  }, []);

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!formName.trim()) {
      setFormError('Product name is required');
      return;
    }
    setSubmitting(true);
    try {
      await inventoryApi.createProduct({
        name: formName.trim(),
        generic_name: formGeneric.trim() || undefined,
        category_id: formCategory || undefined,
        is_medicine: formIsMedicine,
        schedule: formIsMedicine && formSchedule ? formSchedule : undefined,
        strength: formStrength || undefined,
        form: formForm || undefined,
        manufacturer: formManufacturer || undefined,
        barcode: formBarcode || undefined,
        hsn_code: formHsn || undefined,
        gst_rate: formGstRate,
        mrp: formMrp || undefined,
        purchase_rate: formPurchaseRate || undefined,
        unit: formUnit,
        reorder_level: parseInt(formReorderLevel) || 10,
        requires_prescription: formSchedule === 'H' || formSchedule === 'H1' || formSchedule === 'X',
      });
      setShowAddModal(false);
      resetForm();
      fetchProducts();
    } catch (err: any) {
      setFormError(err?.error?.message || 'Failed to save product');
    } finally {
      setSubmitting(false);
    }
  };

  const resetForm = () => {
    setFormName('');
    setFormGeneric('');
    setFormCategory('');
    setFormIsMedicine(true);
    setFormSchedule('');
    setFormStrength('');
    setFormForm('Tablet');
    setFormManufacturer('');
    setFormBarcode('');
    setFormHsn('300490');
    setFormGstRate('12.00');
    setFormMrp('');
    setFormPurchaseRate('');
    setFormUnit('Strip');
    setFormReorderLevel('10');
    setFormError('');
  };

  return (
    <div className="space-y-4 sm:space-y-6 w-full min-w-0">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 bg-white p-3.5 sm:p-5 rounded-xl border border-slate-200 shadow-xs">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <Package className="w-5 h-5 sm:w-6 sm:h-6 text-emerald-600" />
            Inventory & Catalog
          </h1>
          <p className="hidden sm:block text-sm text-slate-500 mt-0.5">
            Manage pharmaceutical and general merchandise, schedules, tax rates, and live stock.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              resetForm();
              setShowAddModal(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-600 text-white rounded-lg text-sm font-semibold hover:bg-emerald-700 shadow-sm transition"
          >
            <Plus className="w-4 h-4" />
            Add Product
          </button>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col md:flex-row gap-4 items-center justify-between bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
        <div className="relative flex-1 w-full">
          <Search className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
          <input
            type="text"
            placeholder="Search by product name, generic salt, composition, or barcode..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-4 py-2 rounded-lg border border-slate-200 text-sm focus:outline-hidden focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500"
          />
        </div>
        <div className="flex items-center gap-2 w-full md:w-auto">
          <Filter className="w-4 h-4 text-slate-500" />
          <div className="inline-flex p-1 bg-slate-100 rounded-lg text-xs font-medium">
            <button
              onClick={() => setFilterType('all')}
              className={`px-3 py-1.5 rounded-md transition ${filterType === 'all' ? 'bg-white shadow-xs text-slate-900 font-semibold' : 'text-slate-600'}`}
            >
              All Items
            </button>
            <button
              onClick={() => setFilterType('medicine')}
              className={`px-3 py-1.5 rounded-md transition ${filterType === 'medicine' ? 'bg-white shadow-xs text-emerald-700 font-semibold' : 'text-slate-600'}`}
            >
              Medicines
            </button>
            <button
              onClick={() => setFilterType('general')}
              className={`px-3 py-1.5 rounded-md transition ${filterType === 'general' ? 'bg-white shadow-xs text-blue-700 font-semibold' : 'text-slate-600'}`}
            >
              General Goods
            </button>
          </div>
        </div>
      </div>

      {/* Products Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[740px] text-left text-sm text-slate-700">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-5 py-3.5">Product Name & Salt</th>
                <th className="px-4 py-3.5 whitespace-nowrap">Type / Schedule</th>
                <th className="px-4 py-3.5 whitespace-nowrap">HSN & GST</th>
                <th className="px-4 py-3.5 whitespace-nowrap">MRP / Purchase</th>
                <th className="px-4 py-3.5 text-center whitespace-nowrap">Available Stock</th>
                <th className="px-4 py-3.5 text-right whitespace-nowrap">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="text-center py-12 text-slate-400">
                    <div className="flex flex-col items-center justify-center space-y-2">
                      <div className="w-6 h-6 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" />
                      <span className="text-xs font-medium text-slate-500">Loading inventory catalog...</span>
                    </div>
                  </td>
                </tr>
              ) : products.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-12 text-slate-400">
                    No products found matching your search.
                  </td>
                </tr>
              ) : (
                products.map((p) => {
                  const stockTotal = p.stock?.available_qty ?? 0;
                  const isLow = stockTotal <= p.reorder_level;
                  return (
                    <tr key={p.id} className="hover:bg-slate-50 transition cursor-pointer" onClick={() => handleOpenProductModal(p)}>
                      <td className="px-5 py-3.5">
                        <div className="font-semibold text-slate-900">{p.name}</div>
                        {p.generic_name && (
                          <div className="text-xs text-slate-500 font-mono mt-0.5">{p.generic_name}</div>
                        )}
                        <div className="text-xs text-slate-400 mt-0.5">
                          {p.form || 'Unit'} • {p.strength || p.unit} {p.manufacturer ? `• ${p.manufacturer}` : ''}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <div className="flex flex-col gap-1 items-start">
                          {p.is_medicine ? (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                              Medicine
                            </span>
                          ) : (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium bg-blue-50 text-blue-700 border border-blue-200">
                              General Store
                            </span>
                          )}
                          {p.schedule && (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-300">
                              Schedule {p.schedule}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <div className="text-xs font-mono text-slate-600 tabular-nums">{p.hsn_code || '—'}</div>
                        <div className="text-xs font-medium text-slate-500 tabular-nums">{p.gst_rate}% GST</div>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <div className="font-semibold text-slate-900 tabular-nums">₹{p.mrp || '0.00'}</div>
                        <div className="text-xs text-slate-400 tabular-nums">Cost: ₹{p.purchase_rate || '0.00'}</div>
                      </td>
                      <td className="px-4 py-3.5 text-center whitespace-nowrap">
                        <span
                          className={`inline-flex items-baseline gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold tabular-nums border ${
                            stockTotal === 0
                              ? 'bg-rose-50 text-rose-700 border-rose-200'
                              : isLow
                              ? 'bg-amber-50 text-amber-800 border-amber-200'
                              : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                          }`}
                        >
                          <span className="font-bold">{stockTotal}</span>
                          <span className="font-medium opacity-85">{p.unit}</span>
                        </span>
                        {isLow && stockTotal > 0 && (
                          <div className="text-[10px] font-medium text-amber-600 mt-1">Low Stock</div>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleOpenProductModal(p);
                          }}
                          className="text-xs font-semibold text-emerald-600 hover:text-emerald-800 p-1 whitespace-nowrap cursor-pointer"
                        >
                          Details & Batches →
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Product Detail Modal */}
      {selectedProduct && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-5 sm:p-6 shadow-xl border border-slate-200 space-y-5 animate-in fade-in max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-start">
              <div>
                <h3 className="text-xl font-bold text-slate-900">{selectedProduct.name}</h3>
                <p className="text-sm text-slate-500">{selectedProduct.generic_name || 'General Product'}</p>
              </div>
              <button
                onClick={() => setSelectedProduct(null)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 bg-slate-50 p-4 rounded-xl text-xs">
              <div>
                <span className="text-slate-400 block">Category</span>
                <span className="font-semibold text-slate-800">{selectedProduct.category?.name || 'Uncategorized'}</span>
              </div>
              <div>
                <span className="text-slate-400 block">HSN Code</span>
                <span className="font-semibold font-mono text-slate-800">{selectedProduct.hsn_code || '—'}</span>
              </div>
              <div>
                <span className="text-slate-400 block">GST Rate</span>
                <span className="font-semibold text-slate-800">{selectedProduct.gst_rate}%</span>
              </div>
              <div>
                <span className="text-slate-400 block">Reorder Level</span>
                <span className="font-semibold text-slate-800">{selectedProduct.reorder_level} {selectedProduct.unit}</span>
              </div>
            </div>

            {/* Batch breakdown */}
            <div>
              <h4 className="text-sm font-bold text-slate-900 mb-2">Available Batches (FEFO Sorted)</h4>
              {selectedProduct.stock?.batches && selectedProduct.stock.batches.length > 0 ? (
                <div className="space-y-2 max-h-56 overflow-y-auto">
                  {selectedProduct.stock.batches.map((b) => (
                    <div
                      key={b.id}
                      className="flex items-center justify-between p-3 rounded-lg border border-slate-200 text-xs bg-white"
                    >
                      <div>
                        <div className="font-mono font-bold text-slate-800">Batch: {b.batch_number}</div>
                        <div className="text-slate-500 mt-0.5">
                          Exp: {b.expiry_date || 'No Expiry (General)'} • MRP: ₹{b.mrp}
                        </div>
                      </div>
                      <div className="text-right">
                        <span className="font-bold text-slate-900 text-sm">{b.available_qty}</span>
                        <span className="text-slate-400 text-[10px] block">in stock</span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-xs text-slate-400 bg-slate-50 p-4 rounded-lg text-center">
                  No active batches in stock. Receive stock via Purchases/GRN.
                </div>
              )}
            </div>

            <div className="flex justify-end">
              <button
                onClick={() => setSelectedProduct(null)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium rounded-lg text-xs"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Product Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-xl w-full p-6 shadow-xl border border-slate-200 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center pb-3 border-b border-slate-100">
              <h3 className="text-lg font-bold text-slate-900">Add New Catalog Product</h3>
              <button onClick={() => setShowAddModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            {formError && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-lg">
                {formError}
              </div>
            )}

            <form onSubmit={handleCreateProduct} className="space-y-4 text-xs">
              <div className="flex gap-4">
                <label className="flex items-center gap-2 cursor-pointer font-medium text-slate-700">
                  <input
                    type="radio"
                    name="productType"
                    checked={formIsMedicine}
                    onChange={() => setFormIsMedicine(true)}
                    className="text-emerald-600 focus:ring-emerald-500"
                  />
                  Pharmaceutical Medicine
                </label>
                <label className="flex items-center gap-2 cursor-pointer font-medium text-slate-700">
                  <input
                    type="radio"
                    name="productType"
                    checked={!formIsMedicine}
                    onChange={() => {
                      setFormIsMedicine(false);
                      setFormSchedule('');
                    }}
                    className="text-emerald-600 focus:ring-emerald-500"
                  />
                  General Store Merchandise
                </label>
              </div>

              <div>
                <label className="block text-slate-600 font-semibold mb-1">Product Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g., Augmentin 625 Duo Tablet or Dettol 250ml"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:border-emerald-500 focus:outline-hidden"
                />
              </div>

              <div>
                <label className="block text-slate-600 font-semibold mb-1">Category</label>
                <select
                  value={formCategory}
                  onChange={(e) => setFormCategory(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs"
                >
                  <option value="">-- Choose Category --</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              {formIsMedicine && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-600 font-semibold mb-1">Generic / Salt Name</label>
                    <input
                      type="text"
                      placeholder="e.g. Amoxicillin + Clavulanic Acid"
                      value={formGeneric}
                      onChange={(e) => setFormGeneric(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-600 font-semibold mb-1">Controlled Schedule</label>
                    <select
                      value={formSchedule}
                      onChange={(e) => setFormSchedule(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs"
                    >
                      <option value="">None (Regular OTC)</option>
                      <option value="H">Schedule H (Prescription required)</option>
                      <option value="H1">Schedule H1 (Controlled register)</option>
                      <option value="X">Schedule X (Strict narcotic/psychotropic)</option>
                    </select>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Dosage Form</label>
                  <input
                    type="text"
                    placeholder="Tablet, Syrup, etc."
                    value={formForm}
                    onChange={(e) => setFormForm(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Strength</label>
                  <input
                    type="text"
                    placeholder="e.g. 500mg, 100ml"
                    value={formStrength}
                    onChange={(e) => setFormStrength(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Unit of Measure</label>
                  <input
                    type="text"
                    placeholder="Strip, Bottle, Nos"
                    value={formUnit}
                    onChange={(e) => setFormUnit(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">HSN Code</label>
                  <input
                    type="text"
                    placeholder="300490"
                    value={formHsn}
                    onChange={(e) => setFormHsn(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">GST Rate (%)</label>
                  <select
                    value={formGstRate}
                    onChange={(e) => setFormGstRate(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs font-semibold"
                  >
                    <option value="0.00">0% (Nil)</option>
                    <option value="5.00">5%</option>
                    <option value="12.00">12% (Standard Pharma)</option>
                    <option value="18.00">18% (General Store / Cosmetics)</option>
                    <option value="28.00">28%</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Default MRP (₹)</label>
                  <input
                    type="number"
                    step="0.01"
                    placeholder="120.00"
                    value={formMrp}
                    onChange={(e) => setFormMrp(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Barcode / EAN</label>
                  <input
                    type="text"
                    placeholder="Scan or enter code"
                    value={formBarcode}
                    onChange={(e) => setFormBarcode(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs font-mono"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 border border-slate-200 rounded-lg text-slate-600 font-medium hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 bg-emerald-600 text-white rounded-lg font-semibold hover:bg-emerald-700 disabled:opacity-50"
                >
                  {submitting ? 'Saving...' : 'Save Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
