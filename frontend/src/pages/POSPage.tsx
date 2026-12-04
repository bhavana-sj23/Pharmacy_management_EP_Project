import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import QRCode from 'qrcode';
import { useAuth } from '../context/AuthContext';
import {
  Search,
  ShoppingCart,
  Trash2,
  Plus,
  Minus,
  Banknote,
  QrCode,
  FileText,
  AlertTriangle,
  Clock,
  Printer,
  X,
  CheckCircle2,
  RotateCcw,
  MessageCircle,
  Sparkles,
  Mic,
  MicOff,
  Mail
} from 'lucide-react';
import { inventoryApi, batchApi, posApi, orgApi } from '../services/api';
import { buildWhatsAppUrl, formatWhatsAppInvoiceMessage } from '../lib/whatsapp';
import {
  isSpeechRecognitionSupported,
  parseVoiceCartCommand,
  speakText,
  stopSpeaking,
} from '../lib/voice';
import type { Product, Batch, SalesInvoice, CashRegisterSession } from '../types';

interface CartItem {
  product: Product;
  batch: Batch;
  availableBatches: Batch[];
  quantity: number;
  unit_price: string;
  discount_pct: string;
  free_quantity: number;
}

export const POSPage: React.FC = () => {
  const { hasPermission } = useAuth();

  // Cart state
  const [cart, setCart] = useState<CartItem[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<Product[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [substituteBanner, setSubstituteBanner] = useState<string | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [voiceStatus, setVoiceStatus] = useState<string | null>(null);
  const recognitionRef = useRef<any>(null);
  const [selectedIndex] = useState(0);

  const speechSupported = isSpeechRecognitionSupported();

  useEffect(() => {
    return () => {
      recognitionRef.current?.abort?.();
      stopSpeaking();
    };
  }, []);

  // Global bill discount & adjustments
  const [billDiscountAmount, setBillDiscountAmount] = useState('0.00');

  // Customer & Doctor
  const [customerName, setCustomerName] = useState('Walk-in Customer');
  const [customerPhone, setCustomerPhone] = useState('');
  const [doctorName, setDoctorName] = useState('');
  const [showDoctorField, setShowDoctorField] = useState(false);

  // Cash Register State
  const [registerSession, setRegisterSession] = useState<CashRegisterSession | null>(null);
  const [showRegisterModal, setShowRegisterModal] = useState(false);
  const [registerOpeningVal, setRegisterOpeningVal] = useState('500.00');
  const [registerClosingVal, setRegisterClosingVal] = useState('');
  const [registerNotes] = useState('');

  // Checkout Modal State
  const [showCheckoutModal, setShowCheckoutModal] = useState(false);
  const [paymentMode, setPaymentMode] = useState<'cash' | 'credit'>('cash');
  const [tenderedAmount, setTenderedAmount] = useState<string>('');
  const [checkoutError, setCheckoutError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Completed Invoice / Print Modal State
  const [completedInvoice, setCompletedInvoice] = useState<SalesInvoice | null>(null);
  const [showInvoiceModal, setShowInvoiceModal] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [qrInvoiceUrl, setQrInvoiceUrl] = useState<string>('');
  const [whatsappPhone, setWhatsappPhone] = useState<string>('');
  const [receiptEmail, setReceiptEmail] = useState<string>('');
  const [emailSending, setEmailSending] = useState<boolean>(false);
  const [emailStatus, setEmailStatus] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [lanIp, setLanIp] = useState<string>('');
  const [customHost, setCustomHost] = useState<string>('');
  const [editingHost, setEditingHost] = useState<boolean>(false);
  const [storeSettings, setStoreSettings] = useState<Record<string, string>>({});

  // Held Bills Modal State
  const [heldBills, setHeldBills] = useState<SalesInvoice[]>([]);
  const [showHeldModal, setShowHeldModal] = useState(false);

  // Return Bill Modal State
  const [showReturnModal, setShowReturnModal] = useState(false);
  const [returnInvoiceNo, setReturnInvoiceNo] = useState('');
  const [returnReason, setReturnReason] = useState('Doctor changed medication');
  const [returnMessage, setReturnMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const searchInputRef = useRef<HTMLInputElement>(null);

  // Load initial register session & store settings
  useEffect(() => {
    posApi.getCurrentRegister()
      .then((res) => setRegisterSession(res.session))
      .catch(console.error);

    orgApi.getSettings()
      .then((res) => setStoreSettings(res.settings || {}))
      .catch(console.error);

    posApi.getNetworkHost()
      .then((res) => {
        if (res.lan_ip) setLanIp(res.lan_ip);
      })
      .catch(console.error);
  }, []);

  // Keyboard Shortcuts (F2: Search, F4: Checkout, F8: Hold, F9: Held Bills, F10: Register, Esc: Clear)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F2') {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key === 'F4') {
        e.preventDefault();
        if (cart.length > 0) {
          setShowCheckoutModal(true);
        }
      } else if (e.key === 'F8') {
        e.preventDefault();
        if (cart.length > 0) {
          handleHoldBill();
        }
      } else if (e.key === 'F9') {
        e.preventDefault();
        loadHeldBills();
        setShowHeldModal(true);
      } else if (e.key === 'F10') {
        e.preventDefault();
        setShowRegisterModal(true);
      } else if (e.key === 'Escape') {
        if (searchResults.length > 0) {
          setSearchResults([]);
        } else if (showCheckoutModal) {
          setShowCheckoutModal(false);
        } else if (showHeldModal) {
          setShowHeldModal(false);
        } else if (showRegisterModal) {
          setShowRegisterModal(false);
        } else if (showInvoiceModal) {
          setShowInvoiceModal(false);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [cart, searchResults, showCheckoutModal, showHeldModal, showRegisterModal, showInvoiceModal]);

  // Product Search with Debounce
  useEffect(() => {
    if (!searchQuery.trim()) {
      setSearchResults([]);
      return;
    }

    const timer = setTimeout(async () => {
      try {
        setIsSearching(true);
        const query = searchQuery.trim();

        // Check if barcode exact match
        if (/^\d{8,14}$/.test(query)) {
          try {
            const bcRes = await inventoryApi.getByBarcode(query);
            if (bcRes.product) {
              addProductToCart(bcRes.product);
              setSearchQuery('');
              setSearchResults([]);
              setIsSearching(false);
              return;
            }
          } catch {
            // Not a direct barcode match, proceed to general search
          }
        }

        const res = await inventoryApi.listProducts({ query, per_page: 15 });
        setSearchResults(res.items);
      } catch (err) {
        console.error('Search failed', err);
      } finally {
        setIsSearching(false);
      }
    }, 200);

    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Add Product to Cart with FEFO Auto-allocation
  const addProductToCart = async (product: Product, qtyToAdd = 1): Promise<boolean> => {
    try {
      // Fetch in-stock FEFO batches
      const batchRes = await batchApi.getFefoBatches(product.id);
      const batches = batchRes.batches;

      if (!batches || batches.length === 0) {
        alert(`Cannot add '${product.name}': No in-stock non-expired batch available.`);
        return false;
      }

      const safeQty = Math.max(1, qtyToAdd);
      // Check if product already exists in cart with same batch
      const existingIdx = cart.findIndex((i) => i.product.id === product.id && i.batch.id === batches[0].id);

      if (existingIdx >= 0) {
        const updated = [...cart];
        if (updated[existingIdx].quantity + safeQty > batches[0].quantity) {
          alert(`Insufficient stock in Batch ${batches[0].batch_number}. Available: ${batches[0].quantity}`);
          return false;
        }
        updated[existingIdx].quantity += safeQty;
        setCart(updated);
      } else {
        const defaultBatch = batches[0];
        if (safeQty > defaultBatch.quantity) {
          alert(`Insufficient stock in Batch ${defaultBatch.batch_number}. Available: ${defaultBatch.quantity}`);
          return false;
        }
        const newCartItem: CartItem = {
          product,
          batch: defaultBatch,
          availableBatches: batches,
          quantity: safeQty,
          unit_price: defaultBatch.mrp,
          discount_pct: '0.00',
          free_quantity: 0,
        };
        setCart((prev) => [newCartItem, ...prev]);
      }

      setSearchQuery('');
      setSearchResults([]);
      searchInputRef.current?.focus();
      return true;
    } catch (err: any) {
      alert(err?.error?.message || 'Failed to allocate batch for product');
      return false;
    }
  };

  const updateCartItemQuantity = (index: number, newQty: number) => {
    if (newQty <= 0) {
      removeCartItem(index);
      return;
    }
    const item = cart[index];
    if (newQty > item.batch.quantity) {
      alert(`Max available stock in batch ${item.batch.batch_number} is ${item.batch.quantity} units.`);
      return;
    }
    const updated = [...cart];
    updated[index].quantity = newQty;
    setCart(updated);
  };

  const updateCartItemBatch = (index: number, batchId: string) => {
    const updated = [...cart];
    const found = updated[index].availableBatches.find((b) => b.id === batchId);
    if (found) {
      updated[index].batch = found;
      updated[index].unit_price = found.mrp;
      if (updated[index].quantity > found.quantity) {
        updated[index].quantity = Math.max(1, found.quantity);
      }
      setCart(updated);
    }
  };

  const updateCartItemDiscount = (index: number, discountPct: string) => {
    const updated = [...cart];
    updated[index].discount_pct = discountPct;
    setCart(updated);
  };

  const removeCartItem = (index: number) => {
    setCart((prev) => prev.filter((_, idx) => idx !== index));
  };

  const clearCart = () => {
    setCart([]);
    setCustomerName('Walk-in Customer');
    setCustomerPhone('');
    setDoctorName('');
    setShowDoctorField(false);
    setBillDiscountAmount('0.00');
  };

  // Calculations
  const subtotal = cart.reduce((acc, item) => {
    const price = parseFloat(item.unit_price) || 0;
    return acc + price * item.quantity;
  }, 0);

  const itemDiscountTotal = cart.reduce((acc, item) => {
    const price = parseFloat(item.unit_price) || 0;
    const disc = parseFloat(item.discount_pct) || 0;
    const gross = price * item.quantity;
    return acc + (gross * disc) / 100;
  }, 0);

  const overallDiscount = parseFloat(billDiscountAmount) || 0;
  const netBeforeTaxAndRound = Math.max(0, subtotal - itemDiscountTotal - overallDiscount);

  // Calculate taxes
  const totalTax = cart.reduce((acc, item) => {
    const price = parseFloat(item.unit_price) || 0;
    const disc = parseFloat(item.discount_pct) || 0;
    const netLine = (price * item.quantity) * (1 - disc / 100);
    const gst = parseFloat(item.product.gst_rate) || 0;
    if (item.product.includes_gst && gst > 0) {
      const taxable = netLine / (1 + gst / 100);
      return acc + (netLine - taxable);
    } else {
      return acc + (netLine * gst) / 100;
    }
  }, 0);

  // Round to nearest rupee
  const grandTotal = Math.round(netBeforeTaxAndRound);
  const roundOff = (grandTotal - netBeforeTaxAndRound).toFixed(2);

  // Controlled drug verification in cart
  const hasScheduleDrugs = cart.some(
    (i) => i.product.is_controlled || (i.product.schedule && ['H', 'H1', 'X'].includes(i.product.schedule))
  );

  // Checkout Execution
  const generateInvoiceQR = async (invoiceId: string, overrideHost?: string) => {
    let hostToUse = overrideHost || customHost;
    if (!hostToUse) {
      if ((window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') && lanIp && lanIp !== '127.0.0.1') {
        hostToUse = `${lanIp}:${window.location.port || '5173'}`;
      } else {
        hostToUse = window.location.host;
      }
    }
    const invoiceUrl = `${window.location.protocol}//${hostToUse}/invoice/${invoiceId}`;
    setQrInvoiceUrl(invoiceUrl);
    try {
      const qr = await QRCode.toDataURL(invoiceUrl, {
        width: 180,
        margin: 1,
        color: { dark: '#064e3b', light: '#ffffff' },
      });
      setQrDataUrl(qr);
    } catch (qrErr) {
      console.error('Failed to generate invoice QR code', qrErr);
    }
  };

  const handleCompleteCheckout = async () => {
    setCheckoutError('');
    if (cart.length === 0) {
      setCheckoutError('Cannot checkout an empty cart.');
      return;
    }
    if (hasScheduleDrugs && !doctorName.trim()) {
      setCheckoutError('Doctor Name is required when dispensing Schedule H/H1/X medications.');
      return;
    }
    if (paymentMode === 'credit' && !customerPhone.trim()) {
      setCheckoutError('Customer phone is required for credit / Udhaar sales.');
      return;
    }

    setIsSubmitting(true);
    try {
      const payload = {
        customer_name: customerName,
        customer_phone: customerPhone || undefined,
        doctor_name: doctorName || undefined,
        payment_mode: paymentMode,
        discount_amount: billDiscountAmount,
        items: cart.map((i) => ({
          product_id: i.product.id,
          batch_id: i.batch.id,
          quantity: i.quantity,
          unit_price: i.unit_price,
          discount_pct: i.discount_pct,
          free_quantity: i.free_quantity,
        })),
      };

      const res = await posApi.checkout(payload);
      setCompletedInvoice(res.invoice);
      setWhatsappPhone(customerPhone || res.invoice.customer_phone || '');
      setEmailStatus(null);
      setShowCheckoutModal(false);
      setShowInvoiceModal(true);
      clearCart();

      // Generate Invoice QR Code for Customer Mobile Download (using Wi-Fi LAN IP)
      generateInvoiceQR(res.invoice.id);

      // Refresh cash register balance
      posApi.getCurrentRegister().then((r) => setRegisterSession(r.session)).catch(console.error);
    } catch (err: any) {
      setCheckoutError(err?.error?.message || 'Checkout failed. Please check stock and amounts.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Hold Bill
  const handleHoldBill = async () => {
    try {
      await posApi.holdBill({
        customer_name: customerName,
        customer_phone: customerPhone,
        items: cart.map((i) => ({
          product_id: i.product.id,
          batch_id: i.batch.id,
          batch_number: i.batch.batch_number,
          quantity: i.quantity,
          unit_price: i.unit_price,
        })),
      });
      alert('Cart placed on hold.');
      clearCart();
    } catch (err: any) {
      alert(err?.error?.message || 'Failed to hold bill');
    }
  };

  // Load Held Bills
  const loadHeldBills = async () => {
    try {
      const res = await posApi.listHeldBills();
      setHeldBills(res.held_invoices);
    } catch (err) {
      console.error(err);
    }
  };

  // Resume Held Bill
  const handleResumeBill = async (held: SalesInvoice) => {
    try {
      clearCart();
      setCustomerName(held.customer_name);
      setCustomerPhone(held.customer_phone || '');
      setDoctorName(held.doctor_name || '');

      // Load products for each held item
      const newCart: CartItem[] = [];
      for (const item of held.items || []) {
        const prodRes = await inventoryApi.getProduct(item.product_id);
        const batchRes = await batchApi.getFefoBatches(item.product_id);
        if (batchRes.batches && batchRes.batches.length > 0) {
          const matchedBatch = batchRes.batches.find((b) => b.id === item.batch_id) || batchRes.batches[0];
          newCart.push({
            product: prodRes.product,
            batch: matchedBatch,
            availableBatches: batchRes.batches,
            quantity: item.quantity,
            unit_price: item.unit_price,
            discount_pct: '0.00',
            free_quantity: 0,
          });
        }
      }
      setCart(newCart);
      await posApi.deleteHeldBill(held.id);
      setShowHeldModal(false);
    } catch (err: any) {
      alert(err?.error?.message || 'Failed to resume held bill');
    }
  };

  const handleFindSubstitutes = async (prod: Product, e: React.MouseEvent) => {
    e.stopPropagation();
    const saltQuery = (prod.generic_name || prod.composition || '').split(/[+,/]/)[0]?.trim();
    if (!saltQuery) return;
    setIsSearching(true);
    try {
      const res = await inventoryApi.listProducts({ query: saltQuery, per_page: 12 });
      const inStockAlts = res.items.filter(
        (alt: Product) => alt.id !== prod.id && (alt.stock?.available_qty ?? 0) > 0
      );
      setSearchResults(inStockAlts);
      setSubstituteBanner(
        inStockAlts.length > 0
          ? `In-stock substitutes for ${saltQuery}`
          : `No in-stock substitutes found for ${saltQuery}`
      );
    } catch {
      setSubstituteBanner(`Could not load substitutes for ${saltQuery}`);
    } finally {
      setIsSearching(false);
    }
  };

  const executeVoiceCartAdd = async (spoken: string) => {
    const cmd = parseVoiceCartCommand(spoken);
    if (!cmd.isAddCommand || !cmd.query) return;

    try {
      const res = await inventoryApi.listProducts({ query: cmd.query, per_page: 5 });
      const match = res.items.find((p) => (p.stock?.available_qty ?? 0) > 0);
      if (!match) {
        setSearchQuery(cmd.query);
        const msg = `No in-stock match for "${cmd.query}".`;
        setVoiceError(msg);
        speakText(msg);
        return;
      }
      const added = await addProductToCart(match, cmd.quantity);
      if (added) {
        const okMsg = `Added ${cmd.quantity} × ${match.name}`;
        setVoiceStatus(okMsg);
        speakText(`Added ${cmd.quantity} ${match.name}`);
        setTimeout(() => setVoiceStatus(null), 4000);
      }
    } catch {
      setSearchQuery(cmd.query);
    }
  };

  const handleToggleVoiceSearch = () => {
    setVoiceError(null);
    setVoiceStatus(null);
    if (isListening) {
      recognitionRef.current?.stop?.();
      setIsListening(false);
      return;
    }

    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setVoiceError('Voice search requires Chrome or Edge.');
      return;
    }

    try {
      stopSpeaking();
      let finalTranscript = '';
      const recognition = new SpeechRecognition();
      recognition.lang = 'en-IN';
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;

      recognition.onstart = () => setIsListening(true);
      recognition.onresult = (event: any) => {
        const transcript = Array.from(event.results)
          .map((res: any) => res[0]?.transcript || '')
          .join(' ')
          .trim();
        if (transcript) {
          setSubstituteBanner(null);
          setSearchQuery(transcript);
          searchInputRef.current?.focus();
          const last = event.results[event.results.length - 1];
          if (last?.isFinal) {
            finalTranscript = transcript;
          }
        }
      };
      recognition.onerror = (event: any) => {
        setIsListening(false);
        if (event.error === 'not-allowed') {
          setVoiceError('Microphone access blocked — please allow mic permission.');
        } else if (event.error !== 'aborted') {
          setVoiceError('Could not hear clearly — tap mic and try again.');
        }
      };
      recognition.onend = () => {
        setIsListening(false);
        if (finalTranscript) {
          executeVoiceCartAdd(finalTranscript);
        }
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      setIsListening(false);
      setVoiceError('Unable to start voice search.');
    }
  };

  // Process Sales Return
  const handleProcessReturn = async (e: React.FormEvent) => {
    e.preventDefault();
    setReturnMessage(null);
    if (!returnInvoiceNo.trim()) {
      setReturnMessage({ type: 'error', text: 'Invoice number is required.' });
      return;
    }
    try {
      const searchRes = await posApi.listInvoices({ query: returnInvoiceNo.trim() });
      if (!searchRes.items || searchRes.items.length === 0) {
        setReturnMessage({ type: 'error', text: `Invoice '${returnInvoiceNo}' not found.` });
        return;
      }
      const inv = searchRes.items[0];
      const res = await posApi.processReturn(inv.id, { reason: returnReason });
      setReturnMessage({
        type: 'success',
        text: `Sales return processed! Credit Note #${res.credit_note.invoice_number} created for ₹${res.credit_note.total_amount}. Stock reversed.`,
      });
      setReturnInvoiceNo('');
    } catch (err: any) {
      setReturnMessage({ type: 'error', text: err?.error?.message || 'Failed to process return.' });
    }
  };

  // Cash Register Open / Close Handlers
  const handleOpenRegister = async () => {
    try {
      const res = await posApi.openRegister({
        opening_balance: registerOpeningVal,
        notes: registerNotes,
      });
      setRegisterSession(res.session);
      setShowRegisterModal(false);
    } catch (err: any) {
      alert(err?.error?.message || 'Failed to open register');
    }
  };

  const handleCloseRegister = async () => {
    if (!registerClosingVal) {
      alert('Please enter actual physical counted cash in drawer.');
      return;
    }
    try {
      const res = await posApi.closeRegister({
        closing_balance: registerClosingVal,
        notes: registerNotes,
      });
      setRegisterSession(res.session);
      alert(`Shift closed. Discrepancy: ₹${res.session.discrepancy}`);
      setShowRegisterModal(false);
    } catch (err: any) {
      alert(err?.error?.message || 'Failed to close register');
    }
  };

  return (
    <div className="flex flex-col min-h-[calc(100vh-5rem)] lg:h-[calc(100vh-5rem)] gap-2.5 sm:gap-3 select-none w-full min-w-0">
      {/* Top POS Action Toolbar */}
      <div className="bg-white p-2 sm:p-3 rounded-xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-3 w-full min-w-0">
        <div className="flex items-center justify-between sm:justify-start gap-2.5">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center font-bold text-xs shrink-0">
              POS
            </div>
            <div>
              <span className="font-bold text-slate-900 text-sm block">Billing Counter</span>
            </div>
          </div>

          <div className="hidden md:flex items-center gap-1.5 text-xs text-slate-500 bg-slate-50 px-2.5 py-1 rounded-lg border border-slate-200">
            <span className="font-mono bg-white px-1.5 py-0.5 rounded-sm border border-slate-200 text-[10px] font-bold">F2</span>
            <span>Search</span>
            <span className="mx-1 text-slate-300">•</span>
            <span className="font-mono bg-white px-1.5 py-0.5 rounded-sm border border-slate-200 text-[10px] font-bold">F4</span>
            <span>Pay</span>
            <span className="mx-1 text-slate-300">•</span>
            <span className="font-mono bg-white px-1.5 py-0.5 rounded-sm border border-slate-200 text-[10px] font-bold">F8</span>
            <span>Hold</span>
          </div>
        </div>

        {/* Action Buttons: Smooth horizontal scroll pills on mobile, never wrapping into ugly tall boxes */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5 w-full sm:w-auto">
          {/* Shift Status Button */}
          <button
            onClick={() => setShowRegisterModal(true)}
            className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-semibold border transition whitespace-nowrap shrink-0 ${
              registerSession && registerSession.status === 'open'
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                : 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
            }`}
          >
            <Banknote className="w-3.5 h-3.5" />
            <span>
              {registerSession && registerSession.status === 'open'
                ? `Shift Open (₹${registerSession.cash_sales})`
                : 'Cash Drawer'}
            </span>
          </button>

          {/* Held Bills Button */}
          <button
            onClick={() => {
              loadHeldBills();
              setShowHeldModal(true);
            }}
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold border border-slate-200 transition whitespace-nowrap shrink-0"
          >
            <Clock className="w-3.5 h-3.5" />
            <span>Held Bills</span>
          </button>

          {/* Sales Return Button */}
          <button
            onClick={() => {
              setReturnMessage(null);
              setShowReturnModal(true);
            }}
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold border border-slate-200 transition whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Returns</span>
          </button>

          {/* Prescriptions Quick Access */}
          {hasPermission('rx:read') && (
            <Link
              to="/prescriptions"
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 rounded-lg text-xs font-semibold border border-emerald-200 transition whitespace-nowrap shrink-0"
              title="Open Prescriptions (Rx) Register"
            >
              <FileText className="w-3.5 h-3.5 text-emerald-600" />
              <span>Rx Register</span>
            </Link>
          )}
        </div>
      </div>

      {/* Main Grid: Left Cart (65%) & Right Summary/Search (35%) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 flex-1 min-h-0 w-full min-w-0">
        {/* Left Side: Product Search + Cart Table (8 Cols) */}
        <div className="w-full min-w-0 lg:col-span-8 flex flex-col bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          {/* Product Search Bar */}
          <div className="p-3 border-b border-slate-200 relative bg-slate-50/50">
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
              <input
                ref={searchInputRef}
                type="text"
                placeholder={
                  isListening
                    ? 'Listening… speak medicine name (e.g. Dolo 650)...'
                    : 'Scan barcode, type, or tap mic to speak medicine name (F2)...'
                }
                value={searchQuery}
                onChange={(e) => {
                  setSubstituteBanner(null);
                  setSearchQuery(e.target.value);
                }}
                className={`w-full pl-9 ${speechSupported ? 'pr-24' : 'pr-4'} py-2.5 bg-white border rounded-lg text-sm font-medium focus:outline-hidden shadow-2xs transition ${
                  isListening
                    ? 'border-rose-400 ring-2 ring-rose-500/20'
                    : 'border-slate-200 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500'
                }`}
              />
              <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1.5">
                {isSearching && (
                  <span className="text-[11px] text-slate-400 hidden sm:inline">Searching...</span>
                )}
                {speechSupported && (
                  <button
                    type="button"
                    onClick={handleToggleVoiceSearch}
                    title={isListening ? 'Stop voice search' : 'Voice search (say medicine name)'}
                    aria-label={isListening ? 'Stop voice search' : 'Voice search'}
                    className={`inline-flex items-center gap-1 px-2 py-1.5 rounded-md text-xs font-semibold transition cursor-pointer ${
                      isListening
                        ? 'bg-rose-600 text-white animate-pulse shadow-xs'
                        : 'bg-slate-100 hover:bg-emerald-50 text-slate-600 hover:text-emerald-700 border border-slate-200'
                    }`}
                  >
                    {isListening ? (
                      <>
                        <MicOff className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">Listening</span>
                      </>
                    ) : (
                      <Mic className="w-3.5 h-3.5" />
                    )}
                  </button>
                )}
              </div>
            </div>
            {voiceStatus && (
              <p className="mt-1.5 text-[11px] font-semibold text-emerald-700">{voiceStatus}</p>
            )}
            {voiceError && (
              <p className="mt-1.5 text-[11px] font-medium text-rose-600">{voiceError}</p>
            )}

            {/* Search Autocomplete Dropdown */}
            {(searchResults.length > 0 || substituteBanner) && (
              <div className="absolute left-3 right-3 top-14 bg-white border border-slate-200 rounded-xl shadow-xl z-50 max-h-72 overflow-y-auto divide-y divide-slate-100">
                {substituteBanner && (
                  <div className="px-3 py-2 bg-sky-50 border-b border-sky-100 flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-sky-800 flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-sky-600" />
                      {substituteBanner}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setSubstituteBanner(null);
                        setSearchResults([]);
                      }}
                      className="text-sky-700 hover:text-sky-900 font-medium underline cursor-pointer"
                    >
                      Close
                    </button>
                  </div>
                )}
                {searchResults.map((prod, idx) => {
                  const avail = prod.stock?.available_qty ?? 0;
                  const hasSalt = Boolean(prod.generic_name || prod.composition);
                  return (
                  <div
                    key={prod.id}
                    onClick={() => addProductToCart(prod)}
                    className={`p-3 hover:bg-emerald-50/80 cursor-pointer flex items-center justify-between gap-2 transition ${
                      idx === selectedIndex ? 'bg-emerald-50/60' : ''
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-slate-900 text-sm">{prod.name}</span>
                        {prod.schedule && (
                          <span className="px-1.5 py-0.2 rounded-sm text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-300 font-mono">
                            Sched {prod.schedule}
                          </span>
                        )}
                        {!prod.is_medicine && (
                          <span className="px-1.5 py-0.2 rounded-sm text-[10px] font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                            General
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5 truncate">
                        {prod.generic_name && <span className="font-mono text-slate-600">{prod.generic_name} • </span>}
                        {prod.form} • {prod.strength || prod.unit} • {prod.manufacturer || ''}
                      </div>
                    </div>
                    <div className="text-right shrink-0 flex flex-col items-end gap-1">
                      <div className="font-bold text-slate-900 text-sm">₹{prod.mrp || '0.00'}</div>
                      <span
                        className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                          avail === 0
                            ? 'bg-rose-50 text-rose-700 border border-rose-200'
                            : 'bg-emerald-50 text-emerald-700'
                        }`}
                      >
                        {avail} {prod.unit} in stock
                      </span>
                      {avail === 0 && hasSalt && (
                        <button
                          type="button"
                          onClick={(e) => handleFindSubstitutes(prod, e)}
                          className="text-[11px] font-semibold text-sky-700 hover:text-sky-900 bg-sky-50 border border-sky-200 rounded-md px-2 py-0.5 cursor-pointer"
                        >
                          Find Salt Substitutes
                        </button>
                      )}
                    </div>
                  </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Cart Table */}
          <div className="flex-1 overflow-x-auto overflow-y-auto">
            {cart.length === 0 ? (
              <div className="h-full min-h-[220px] flex flex-col items-center justify-center p-8 text-slate-400 text-center">
                <ShoppingCart className="w-12 h-12 text-slate-300 stroke-1 mb-2" />
                <p className="font-semibold text-slate-700 text-sm">Counter Cart is Empty</p>
                <p className="text-xs text-slate-400 mt-1 max-w-sm">
                  Scan a product barcode or press <kbd className="font-mono bg-slate-100 px-1.5 py-0.5 rounded-sm border border-slate-200">F2</kbd> to search medicines by name or generic salt.
                </p>
              </div>
            ) : (
              <table className="w-full min-w-[560px] text-left text-xs text-slate-700">
                <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider font-semibold text-slate-500 sticky top-0 z-10">
                  <tr>
                    <th className="px-3.5 py-2.5">Item & Salt</th>
                    <th className="px-2 py-2.5">Batch / Expiry</th>
                    <th className="px-2 py-2.5 text-center">Qty</th>
                    <th className="px-2 py-2.5 text-right">MRP (₹)</th>
                    <th className="px-2 py-2.5 text-right">Disc %</th>
                    <th className="px-2 py-2.5 text-right">Total (₹)</th>
                    <th className="px-2 py-2.5 text-center"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium">
                  {cart.map((item, idx) => {
                    const linePrice = parseFloat(item.unit_price) || 0;
                    const disc = parseFloat(item.discount_pct) || 0;
                    const lineTotal = (linePrice * item.quantity * (1 - disc / 100)).toFixed(2);
                    return (
                      <tr key={idx} className="hover:bg-slate-50/70 transition">
                        <td className="px-3.5 py-2.5">
                          <div className="font-bold text-slate-900 text-sm leading-tight">
                            {item.product.name}
                          </div>
                          <div className="text-[11px] text-slate-400 mt-0.5 flex items-center gap-1.5">
                            {item.product.generic_name && <span>{item.product.generic_name}</span>}
                            {item.product.schedule && (
                              <span className="font-bold text-amber-700 bg-amber-50 px-1 py-0.2 rounded-xs border border-amber-200">
                                Sched {item.product.schedule}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-2 py-2.5">
                          {item.availableBatches.length > 1 ? (
                            <select
                              value={item.batch.id}
                              onChange={(e) => updateCartItemBatch(idx, e.target.value)}
                              className="font-mono text-xs border border-slate-200 rounded-md p-1 bg-white font-semibold text-slate-800"
                            >
                              {item.availableBatches.map((b) => (
                                <option key={b.id} value={b.id}>
                                  {b.batch_number} (Exp: {b.expiry_date || 'None'} • {b.quantity} left)
                                </option>
                              ))}
                            </select>
                          ) : (
                            <div>
                              <span className="font-mono font-bold text-slate-800 text-xs">{item.batch.batch_number}</span>
                              <span className="text-[10px] text-slate-400 block">
                                Exp: {item.batch.expiry_date || 'General'}
                              </span>
                            </div>
                          )}
                        </td>
                        <td className="px-2 py-2.5 text-center">
                          <div className="inline-flex items-center border border-slate-200 rounded-lg bg-white shadow-2xs">
                            <button
                              onClick={() => updateCartItemQuantity(idx, item.quantity - 1)}
                              className="p-1 hover:bg-slate-100 text-slate-500 rounded-l-md"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <input
                              type="number"
                              min="1"
                              value={item.quantity}
                              onChange={(e) => updateCartItemQuantity(idx, parseInt(e.target.value) || 1)}
                              className="w-10 text-center font-bold text-xs border-none focus:outline-hidden p-0"
                            />
                            <button
                              onClick={() => updateCartItemQuantity(idx, item.quantity + 1)}
                              className="p-1 hover:bg-slate-100 text-slate-500 rounded-r-md"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                        </td>
                        <td className="px-2 py-2.5 text-right font-bold text-slate-800">
                          ₹{item.unit_price}
                        </td>
                        <td className="px-2 py-2.5 text-right">
                          <input
                            type="number"
                            min="0"
                            max="100"
                            value={item.discount_pct}
                            onChange={(e) => updateCartItemDiscount(idx, e.target.value)}
                            className="w-12 text-right border border-slate-200 rounded-md p-1 text-xs font-mono font-semibold"
                          />
                        </td>
                        <td className="px-2 py-2.5 text-right font-extrabold text-slate-900 text-sm">
                          ₹{lineTotal}
                        </td>
                        <td className="px-2 py-2.5 text-center">
                          <button
                            onClick={() => removeCartItem(idx)}
                            className="p-1 text-slate-400 hover:text-rose-600 rounded-md transition"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>

          {/* Cart Warning for Schedule H/H1/X */}
          {hasScheduleDrugs && (
            <div className="p-2.5 bg-amber-50 border-t border-amber-200 text-amber-800 text-xs flex items-center gap-2 font-medium">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
              <span>Controlled medicines detected in cart. Doctor name is mandatory before billing.</span>
            </div>
          )}
        </div>

        {/* Right Side: Customer, Calculations & Checkout Button (4 Cols) */}
        <div className="w-full min-w-0 lg:col-span-4 flex flex-col bg-white rounded-xl border border-slate-200 shadow-xs p-3 sm:p-4 justify-between space-y-3 sm:space-y-4">
          <div className="space-y-4">
            {/* Customer Details Section */}
            <div className="space-y-2.5 bg-slate-50 p-3 rounded-xl border border-slate-200 text-xs">
              <span className="font-bold text-slate-800 uppercase tracking-wider text-[10px] block">
                Customer Details
              </span>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[11px] text-slate-500 font-medium block mb-0.5">Customer Name</label>
                  <input
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Walk-in Customer"
                    className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg font-medium text-xs focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-slate-500 font-medium block mb-0.5">Phone Number</label>
                  <input
                    type="text"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="9876543210"
                    className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-mono"
                  />
                </div>
              </div>

              {/* Prescription & Doctor Details: ONLY shown when prescription drugs are in cart OR manually added */}
              {hasScheduleDrugs ? (
                <div className="pt-2 border-t border-amber-200/60 bg-amber-50/60 -mx-3 -mb-2.5 p-2.5 rounded-b-xl space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-amber-900 text-[11px] flex items-center gap-1.5">
                      <FileText className="w-3.5 h-3.5 text-amber-700" />
                      Prescription Required (Schedule H/H1/X)
                    </span>
                    {hasPermission('rx:read') && (
                      <Link
                        to="/prescriptions"
                        className="text-[10px] text-emerald-700 hover:text-emerald-900 font-semibold underline flex items-center gap-0.5"
                      >
                        View Rx →
                      </Link>
                    )}
                  </div>
                  <div>
                    <label className="text-[11px] text-amber-800 font-medium block mb-0.5">
                      Attending Doctor <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={doctorName}
                      onChange={(e) => setDoctorName(e.target.value)}
                      placeholder="e.g. Dr. K. Sharma, MBBS"
                      className={`w-full px-2.5 py-1.5 bg-white border rounded-lg text-xs ${
                        !doctorName.trim() ? 'border-rose-400 bg-rose-50' : 'border-amber-300'
                      }`}
                    />
                  </div>
                </div>
              ) : showDoctorField ? (
                <div className="pt-2 border-t border-slate-200 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] text-slate-500 font-medium block">
                      Attending Doctor (Optional)
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setShowDoctorField(false);
                        setDoctorName('');
                      }}
                      className="text-[10px] text-slate-400 hover:text-slate-600"
                    >
                      Remove
                    </button>
                  </div>
                  <input
                    type="text"
                    value={doctorName}
                    onChange={(e) => setDoctorName(e.target.value)}
                    placeholder="e.g. Dr. Sharma"
                    className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs"
                  />
                </div>
              ) : (
                <div className="pt-0.5 flex justify-end">
                  <button
                    type="button"
                    onClick={() => setShowDoctorField(true)}
                    className="text-[10px] text-slate-400 hover:text-emerald-600 font-medium flex items-center gap-1"
                  >
                    + Add Doctor / Rx Note
                  </button>
                </div>
              )}
            </div>

            {/* Calculations Breakdown */}
            <div className="space-y-2 text-xs pt-1 border-t border-slate-100">
              <div className="flex justify-between text-slate-600">
                <span>Items Subtotal ({cart.reduce((a, c) => a + c.quantity, 0)} units)</span>
                <span className="font-semibold text-slate-800">₹{subtotal.toFixed(2)}</span>
              </div>
              {itemDiscountTotal > 0 && (
                <div className="flex justify-between text-emerald-600">
                  <span>Item Discounts</span>
                  <span className="font-semibold">-₹{itemDiscountTotal.toFixed(2)}</span>
                </div>
              )}
              <div className="flex justify-between items-center text-slate-600">
                <span>Extra Bill Discount (₹)</span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={billDiscountAmount}
                  onChange={(e) => setBillDiscountAmount(e.target.value)}
                  className="w-20 text-right px-2 py-0.5 border border-slate-200 rounded-md font-mono text-xs font-semibold"
                />
              </div>
              <div className="flex justify-between text-slate-500 text-[11px]">
                <span>Total GST Component</span>
                <span>₹{totalTax.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-slate-400 text-[11px]">
                <span>Rounding Adjustment</span>
                <span>{roundOff}</span>
              </div>
            </div>
          </div>

          {/* Net Payable & Action Buttons */}
          <div className="space-y-3 pt-3 border-t border-slate-200">
            <div className="flex justify-between items-baseline bg-slate-900 text-white p-3.5 rounded-xl">
              <div>
                <span className="text-[10px] uppercase tracking-wider font-semibold text-slate-400 block">
                  Net Amount Payable
                </span>
                <span className="text-2xl font-extrabold tracking-tight">₹{grandTotal.toFixed(2)}</span>
              </div>
              <span className="text-xs text-emerald-400 font-mono font-bold">GST Paid</span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={handleHoldBill}
                disabled={cart.length === 0}
                className="py-2.5 px-3 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 font-semibold text-xs flex items-center justify-center gap-1.5 disabled:opacity-40 transition"
              >
                <Clock className="w-3.5 h-3.5" />
                Hold (F8)
              </button>
              <button
                onClick={clearCart}
                disabled={cart.length === 0}
                className="py-2.5 px-3 rounded-lg border border-rose-200 text-rose-700 hover:bg-rose-50 font-semibold text-xs flex items-center justify-center gap-1.5 disabled:opacity-40 transition"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Clear (Esc)
              </button>
            </div>

            <button
              onClick={() => {
                setTenderedAmount(String(grandTotal));
                setShowCheckoutModal(true);
              }}
              disabled={cart.length === 0}
              className="w-full py-3 px-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold text-sm shadow-md shadow-emerald-900/20 flex items-center justify-center gap-2 disabled:opacity-40 transition"
            >
              <CheckCircle2 className="w-4 h-4" />
              Pay & Print Invoice (F4)
            </button>
          </div>
        </div>
      </div>

      {/* Checkout Payment Modal */}
      {showCheckoutModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-5 sm:p-6 shadow-2xl border border-slate-200 space-y-5 animate-in fade-in max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center pb-2 border-b border-slate-100">
              <div>
                <h3 className="text-lg font-bold text-slate-900">Complete Payment</h3>
                <p className="text-xs text-slate-500">Select payment tender mode and confirm bill transaction.</p>
              </div>
              <button onClick={() => setShowCheckoutModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            {checkoutError && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-lg font-medium">
                {checkoutError}
              </div>
            )}

            <div className="bg-slate-900 text-white p-4 rounded-xl flex justify-between items-center">
              <span className="text-xs uppercase text-slate-400 font-semibold">Total Bill Amount</span>
              <span className="text-2xl font-extrabold">₹{grandTotal.toFixed(2)}</span>
            </div>

            {/* Payment Mode Selector: Cash or Udhaar / Credit */}
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setPaymentMode('cash')}
                className={`p-3.5 rounded-xl border flex flex-col items-center justify-center gap-1.5 text-xs font-bold transition ${
                  paymentMode === 'cash'
                    ? 'bg-emerald-50 border-emerald-500 text-emerald-800 ring-2 ring-emerald-500/20'
                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                <Banknote className="w-5 h-5 text-emerald-600" />
                <span>Cash Payment</span>
              </button>
              <button
                type="button"
                onClick={() => setPaymentMode('credit')}
                className={`p-3.5 rounded-xl border flex flex-col items-center justify-center gap-1.5 text-xs font-bold transition ${
                  paymentMode === 'credit'
                    ? 'bg-amber-50 border-amber-500 text-amber-800 ring-2 ring-amber-500/20'
                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                <FileText className="w-5 h-5 text-amber-600" />
                <span>Udhaar / Store Credit</span>
              </button>
            </div>

            {/* Mode-specific tenders */}
            {paymentMode === 'cash' && (
              <div className="space-y-3 bg-slate-50 p-3.5 rounded-xl border border-slate-200 text-xs">
                <div className="flex justify-between items-center">
                  <label className="font-semibold text-slate-700">Cash Tendered by Customer (₹)</label>
                  <input
                    type="number"
                    value={tenderedAmount}
                    onChange={(e) => setTenderedAmount(e.target.value)}
                    className="w-28 px-3 py-1.5 bg-white border border-slate-200 rounded-lg font-mono font-bold text-sm text-right focus:outline-hidden"
                  />
                </div>
                {/* Quick denomination chips */}
                <div className="flex gap-2">
                  {[grandTotal, 100, 200, 500, 2000].map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => setTenderedAmount(String(amt))}
                      className="px-2 py-1 bg-white hover:bg-slate-100 border border-slate-200 rounded-md font-mono text-[11px] font-semibold text-slate-700"
                    >
                      ₹{amt}
                    </button>
                  ))}
                </div>
                {parseFloat(tenderedAmount) >= grandTotal && (
                  <div className="flex justify-between text-emerald-800 font-bold pt-2 border-t border-slate-200">
                    <span>Change to Return to Customer:</span>
                    <span className="text-sm font-mono">₹{(parseFloat(tenderedAmount) - grandTotal).toFixed(2)}</span>
                  </div>
                )}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowCheckoutModal(false)}
                className="px-4 py-2 border border-slate-200 rounded-lg text-slate-600 font-medium text-xs hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={handleCompleteCheckout}
                className="px-6 py-2 bg-emerald-600 text-white rounded-lg font-bold text-xs hover:bg-emerald-700 disabled:opacity-50 transition"
              >
                {isSubmitting ? 'Generating Invoice...' : 'Confirm Bill & Print'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Invoice Receipt Print Modal */}
      {showInvoiceModal && completedInvoice && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-xl w-full p-6 shadow-2xl border border-slate-200 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center pb-2 border-b border-slate-100">
              <div className="flex items-center gap-2 text-emerald-700 font-bold text-sm">
                <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                Invoice #{completedInvoice.invoice_number} Generated
              </div>
              <button onClick={() => setShowInvoiceModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Printable Thermal Receipt Container */}
            <div id="printable-receipt" className="p-4 bg-slate-50 rounded-xl border border-slate-200 text-slate-900 font-mono text-[11px] space-y-3 leading-relaxed">
              {/* Store Header */}
              <div className="text-center space-y-0.5 border-b border-dashed border-slate-300 pb-2">
                <h4 className="font-bold text-sm uppercase tracking-wide">Shree Vinayaka Medicals & General Store</h4>
                <p className="text-[10px] text-slate-600">{storeSettings.store_address || 'Main Road, Mandya, Karnataka - 571401'}</p>
                <p className="text-[10px] text-slate-600">Ph: {storeSettings.store_phone || '9876543210'}</p>
                <div className="text-[9px] text-slate-500 pt-1">
                  <span>GSTIN: {storeSettings.store_gstin || '29ABCDE1234F1Z5'}</span>
                  <span className="mx-1">•</span>
                  <span>DL: 20B-{storeSettings.store_dl_20b || 'KA-1234'} / 21B-{storeSettings.store_dl_21b || 'KA-5678'}</span>
                </div>
              </div>

              {/* Bill Details */}
              <div className="flex justify-between text-[10px] border-b border-dashed border-slate-300 pb-2">
                <div>
                  <div>Bill: <span className="font-bold">{completedInvoice.invoice_number}</span></div>
                  <div>Cust: {completedInvoice.customer_name} {completedInvoice.customer_phone ? `(${completedInvoice.customer_phone})` : ''}</div>
                  {completedInvoice.doctor_name && <div>Dr: {completedInvoice.doctor_name}</div>}
                </div>
                <div className="text-right">
                  <div>Date: {completedInvoice.invoice_date.split('T')[0]}</div>
                  <div>Mode: <span className="font-bold uppercase">{completedInvoice.payment_mode}</span></div>
                </div>
              </div>

              {/* Items Table */}
              <table className="w-full text-left text-[10px]">
                <thead>
                  <tr className="border-b border-slate-300 text-slate-600">
                    <th className="py-1">Item (Batch/Exp)</th>
                    <th className="py-1 text-center">Qty</th>
                    <th className="py-1 text-right">MRP</th>
                    <th className="py-1 text-right">Amt</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-dotted divide-slate-200">
                  {completedInvoice.items?.map((it, idx) => (
                    <tr key={idx}>
                      <td className="py-1">
                        <div className="font-bold">{it.product_name}</div>
                        <div className="text-[9px] text-slate-500">B:{it.batch_number} Exp:{it.expiry_date}</div>
                      </td>
                      <td className="py-1 text-center">{it.quantity}</td>
                      <td className="py-1 text-right">₹{it.unit_price}</td>
                      <td className="py-1 text-right font-bold">₹{it.total_amount}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {/* Totals Breakdown */}
              <div className="border-t border-dashed border-slate-300 pt-2 space-y-1 text-[10px]">
                <div className="flex justify-between">
                  <span>Subtotal:</span>
                  <span>₹{completedInvoice.subtotal}</span>
                </div>
                {parseFloat(completedInvoice.discount_amount) > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>Discount:</span>
                    <span>-₹{completedInvoice.discount_amount}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span>CGST / SGST Tax:</span>
                  <span>₹{completedInvoice.total_tax}</span>
                </div>
                <div className="flex justify-between font-bold text-xs pt-1 border-t border-slate-300">
                  <span>GRAND TOTAL:</span>
                  <span>₹{completedInvoice.total_amount}</span>
                </div>
              </div>

              {/* Customer QR Code to Download E-Bill */}
              {qrDataUrl && (
                <div className="text-center pt-2 border-t border-dashed border-slate-300 space-y-1">
                  <p className="font-bold text-[9px] uppercase tracking-wider text-slate-800">
                    Scan to Download E-Invoice
                  </p>
                  <img src={qrDataUrl} alt="E-Invoice QR Code" className="w-20 h-20 mx-auto" />
                  <p className="text-[8px] text-slate-500 font-mono">Scan via Mobile Camera / Google Lens</p>
                </div>
              )}

              {/* Footer Statutory Notice */}
              <div className="text-center text-[9px] text-slate-500 pt-2 border-t border-dashed border-slate-300">
                <p>Goods once sold cannot be returned without original cash memo.</p>
                <p className="font-semibold text-slate-700 mt-0.5">Thank you for visiting Shree Vinayaka Medicals!</p>
              </div>
            </div>

            {/* Scan QR to Download E-Invoice Card */}
            <div className="p-3.5 bg-emerald-50/70 border border-emerald-200 rounded-xl space-y-2.5">
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="font-bold text-xs text-emerald-950 flex items-center gap-1.5">
                    <QrCode className="w-4 h-4 text-emerald-600" />
                    Scan QR Code to Download E-Invoice
                  </div>
                  <p className="text-[11px] text-emerald-800 leading-tight">
                    Scan with any phone camera or Google Lens. Mobile phone must be on the store Wi-Fi network.
                  </p>
                  <div className="pt-1 flex flex-wrap items-center gap-2">
                    <a
                      href={`/api/v1/pos/public/invoices/${completedInvoice.id}/pdf`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 hover:text-emerald-900 underline"
                    >
                      📥 Download PDF Directly
                    </a>
                    <span className="text-slate-300">•</span>
                    <a
                      href={qrInvoiceUrl || `/invoice/${completedInvoice.id}`}
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs font-semibold text-slate-600 hover:text-slate-900 underline"
                    >
                      Open Web E-Bill
                    </a>
                  </div>
                </div>

                {qrDataUrl && (
                  <div className="p-1.5 bg-white border border-emerald-200 rounded-lg shadow-xs shrink-0 text-center">
                    <img src={qrDataUrl} alt="Invoice QR" className="w-24 h-24 mx-auto" />
                    <span className="text-[9px] font-mono font-bold text-emerald-800 block mt-0.5">SCAN TO GET PDF</span>
                  </div>
                )}
              </div>

              {/* QR Link & Network Address Info */}
              <div className="pt-2 border-t border-emerald-200/60 flex flex-wrap items-center justify-between text-[10px] text-slate-500 gap-2">
                <div className="truncate font-mono">
                  <span className="text-emerald-800 font-semibold">QR Link: </span>
                  <span className="text-slate-700 select-all">{qrInvoiceUrl}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingHost(!editingHost)}
                  className="text-emerald-700 hover:text-emerald-900 font-medium underline"
                >
                  {editingHost ? 'Close' : 'Change Wi-Fi IP / Domain'}
                </button>
              </div>

              {editingHost && (
                <div className="p-2.5 bg-white rounded-lg border border-emerald-200 space-y-2 text-xs">
                  <label className="text-[11px] text-slate-600 font-medium block">
                    Custom Store IP or Domain for QR Code:
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={customHost}
                      onChange={(e) => setCustomHost(e.target.value)}
                      placeholder={lanIp ? `${lanIp}:5173` : 'e.g. 192.168.1.100:5173 or mypharmacy.com'}
                      className="flex-1 px-2.5 py-1 text-xs border border-slate-300 rounded-md font-mono"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        generateInvoiceQR(completedInvoice.id, customHost);
                        setEditingHost(false);
                      }}
                      className="px-3 py-1 bg-emerald-600 text-white rounded-md text-xs font-bold hover:bg-emerald-700"
                    >
                      Update QR
                    </button>
                  </div>
                  <p className="text-[10px] text-slate-400">
                    Detected LAN IP: <span className="font-mono font-bold text-slate-600">{lanIp || '10.201.169.207'}</span>. Ensure your mobile phone is connected to the same Wi-Fi.
                  </p>
                </div>
              )}
            </div>

            {/* Send Digital Invoice via WhatsApp */}
            <div className="p-3.5 bg-white border border-emerald-200 rounded-xl space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                <MessageCircle className="w-4 h-4 text-emerald-600" />
                <span>Send Digital Receipt on WhatsApp</span>
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="tel"
                  value={whatsappPhone}
                  onChange={(e) => setWhatsappPhone(e.target.value)}
                  placeholder="Customer mobile (e.g. 9876543210)"
                  className="flex-1 px-3 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600"
                />
                <a
                  href={buildWhatsAppUrl(
                    whatsappPhone,
                    formatWhatsAppInvoiceMessage({
                      invoiceNumber: completedInvoice.invoice_number,
                      invoiceDate: completedInvoice.invoice_date,
                      customerName: completedInvoice.customer_name,
                      items: completedInvoice.items,
                      totalAmount: completedInvoice.total_amount,
                      invoiceUrl: qrInvoiceUrl || `${window.location.origin}/invoice/${completedInvoice.id}`,
                    })
                  )}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold transition whitespace-nowrap"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>Send on WhatsApp</span>
                </a>
              </div>
            </div>

            {/* Send Digital Invoice via Email (Resend) */}
            <div className="p-3.5 bg-white border border-sky-200 rounded-xl space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                <Mail className="w-4 h-4 text-sky-600" />
                <span>Send Digital Receipt via Email</span>
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="email"
                  value={receiptEmail}
                  onChange={(e) => setReceiptEmail(e.target.value)}
                  placeholder="Customer email (e.g. customer@gmail.com)"
                  className="flex-1 px-3 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-sky-500/20 focus:border-sky-600"
                />
                <button
                  type="button"
                  disabled={emailSending || !receiptEmail.trim()}
                  onClick={async () => {
                    setEmailSending(true);
                    setEmailStatus(null);
                    try {
                      const res = await posApi.emailInvoice(
                        completedInvoice.id,
                        receiptEmail.trim(),
                        qrInvoiceUrl || `${window.location.origin}/invoice/${completedInvoice.id}`
                      );
                      setEmailStatus({ type: 'success', text: res.message });
                    } catch (err: any) {
                      setEmailStatus({
                        type: 'error',
                        text: err?.error?.message || err?.message || 'Failed to send email.',
                      });
                    } finally {
                      setEmailSending(false);
                    }
                  }}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 bg-sky-600 hover:bg-sky-700 text-white rounded-lg text-xs font-semibold transition whitespace-nowrap disabled:opacity-50 cursor-pointer"
                >
                  <Mail className="w-3.5 h-3.5" />
                  <span>{emailSending ? 'Sending...' : 'Send Email'}</span>
                </button>
              </div>
              {emailStatus && (
                <p
                  className={`text-[11px] font-medium ${
                    emailStatus.type === 'success' ? 'text-emerald-700' : 'text-rose-600'
                  }`}
                >
                  {emailStatus.text}
                </p>
              )}
            </div>

            <div className="flex flex-wrap justify-between items-center gap-2 pt-2">
              <button
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-900 text-white rounded-lg font-semibold text-xs hover:bg-slate-800 transition"
              >
                <Printer className="w-4 h-4" />
                Print Receipt
              </button>
              <button
                onClick={() => setShowInvoiceModal(false)}
                className="px-5 py-2 bg-emerald-600 text-white rounded-lg font-bold text-xs hover:bg-emerald-700 transition"
              >
                Next Bill (New Customer)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Held Bills Modal */}
      {showHeldModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-xl border border-slate-200 space-y-4 max-h-[80vh] overflow-y-auto">
            <div className="flex justify-between items-center pb-2 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900">Held Pending Bills</h3>
              <button onClick={() => setShowHeldModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            {heldBills.length === 0 ? (
              <div className="py-8 text-center text-slate-400 text-xs">
                No bills currently held on this terminal.
              </div>
            ) : (
              <div className="space-y-2">
                {heldBills.map((h) => (
                  <div key={h.id} className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex justify-between items-center text-xs">
                    <div>
                      <div className="font-bold text-slate-900">{h.customer_name}</div>
                      <div className="text-[11px] text-slate-500 font-mono mt-0.5">
                        {h.items?.length || 0} items • Held at {h.invoice_date.split('T')[1]?.substring(0, 5)}
                      </div>
                    </div>
                    <button
                      onClick={() => handleResumeBill(h)}
                      className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-lg text-xs"
                    >
                      Resume Cart →
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Cash Register Shift Modal */}
      {showRegisterModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 sm:p-6 shadow-xl border border-slate-200 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center pb-2 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900">Cash Register Shift Reconciliation</h3>
              <button onClick={() => setShowRegisterModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            {registerSession && registerSession.status === 'open' ? (
              <div className="space-y-4 text-xs">
                <div className="bg-emerald-50 border border-emerald-200 p-3 rounded-xl text-emerald-800">
                  <span className="font-bold block">Active Shift In Progress</span>
                  <span>Opened at {registerSession.opened_at.split('T')[1]?.substring(0, 5)} with ₹{registerSession.opening_balance} float.</span>
                </div>

                <div className="grid grid-cols-2 gap-2 bg-slate-50 p-3 rounded-xl text-slate-700">
                  <div>
                    <span className="text-slate-400 block text-[10px]">CASH SALES</span>
                    <span className="font-bold text-sm">₹{registerSession.cash_sales}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px]">UPI SALES</span>
                    <span className="font-bold text-sm">₹{registerSession.upi_sales}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px]">CARD SALES</span>
                    <span className="font-bold text-sm">₹{registerSession.card_sales}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px]">UDHAAR / CREDIT</span>
                    <span className="font-bold text-sm">₹{registerSession.credit_sales}</span>
                  </div>
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    Actual Counted Cash in Till (Physical Float + Sales) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    placeholder="Enter counted notes & coins"
                    value={registerClosingVal}
                    onChange={(e) => setRegisterClosingVal(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg font-bold text-sm focus:outline-hidden"
                  />
                </div>

                <button
                  onClick={handleCloseRegister}
                  className="w-full py-2.5 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-xl text-xs transition"
                >
                  End Shift & Reconcile Discrepancy
                </button>
              </div>
            ) : (
              <div className="space-y-4 text-xs">
                <p className="text-slate-600">
                  Open a new counter shift by declaring the starting cash float in the drawer.
                </p>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Starting Cash Float (₹) *</label>
                  <input
                    type="number"
                    step="0.01"
                    value={registerOpeningVal}
                    onChange={(e) => setRegisterOpeningVal(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg font-bold text-sm focus:outline-hidden"
                  />
                </div>
                <button
                  onClick={handleOpenRegister}
                  className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs transition"
                >
                  Start New Counter Shift
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Sales Return Modal */}
      {showReturnModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 sm:p-6 shadow-xl border border-slate-200 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center pb-2 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900">Sales Return & Credit Note</h3>
              <button onClick={() => setShowReturnModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            {returnMessage && (
              <div
                className={`p-3 rounded-lg text-xs font-medium ${
                  returnMessage.type === 'success'
                    ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                    : 'bg-rose-50 text-rose-800 border border-rose-200'
                }`}
              >
                {returnMessage.text}
              </div>
            )}

            <form onSubmit={handleProcessReturn} className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-700 font-semibold mb-1">Invoice Number to Return *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. INV-MAIN-2526-0001"
                  value={returnInvoiceNo}
                  onChange={(e) => setReturnInvoiceNo(e.target.value.toUpperCase())}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono font-bold text-xs"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Reason for Return *</label>
                <input
                  type="text"
                  required
                  value={returnReason}
                  onChange={(e) => setReturnReason(e.target.value)}
                  placeholder="e.g. Doctor changed dose / patient allergy"
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowReturnModal(false)}
                  className="px-3 py-1.5 border border-slate-200 rounded-lg text-slate-600 font-medium hover:bg-slate-50"
                >
                  Close
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-rose-600 text-white rounded-lg font-bold hover:bg-rose-700"
                >
                  Process Return & Restock
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
