import React, { useState } from 'react';
import { 
  X, 
  ArrowRightLeft, 
  CheckCircle2, 
  AlertTriangle, 
  Clock, 
  UserCheck, 
  Calendar,
  Layers,
  Users,
  PackageCheck
} from 'lucide-react';
import { InventoryItem, CheckoutLog } from '../../types/inventory';
import { soundEffects } from '../../utils/audio';
import { DEFAULT_TEAMS } from '../../services/storageService';

interface CheckoutModalProps {
  item: InventoryItem;
  initialAction?: 'Checkout' | 'Return';
  checkoutLogs: CheckoutLog[];
  onClose: () => void;
  onConfirmCheckout: (
    itemId: string,
    quantity: number,
    responsibleParty: string,
    expectedReturnDate?: string,
    notes?: string,
    team?: string,
    currentUser?: string
  ) => void;
  onConfirmReturn: (
    itemId: string,
    returnedQuantity: number,
    condition: 'Good' | 'Damaged' | 'Needs Repair',
    notes?: string
  ) => void;
}

export const CheckoutModal: React.FC<CheckoutModalProps> = ({
  item,
  initialAction = 'Checkout',
  checkoutLogs,
  onClose,
  onConfirmCheckout,
  onConfirmReturn
}) => {
  const [action, setAction] = useState<'Checkout' | 'Return'>(initialAction);
  const availableQty = item.quantity;

  // Form states
  const [quantity, setQuantity] = useState<number>(1);
  const [selectedTeam, setSelectedTeam] = useState<string>(item.team || DEFAULT_TEAMS[0]);
  const [currentUser, setCurrentUser] = useState<string>(item.currentUser || 'Ahmad');
  const [expectedReturnDate, setExpectedReturnDate] = useState<string>(
    new Date(Date.now() + 86400000 * 7).toISOString().split('T')[0]
  );
  const [condition, setCondition] = useState<'Good' | 'Damaged' | 'Needs Repair'>('Good');
  const [notes, setNotes] = useState<string>('');

  const itemLogs = checkoutLogs.filter((l) => l.itemId === item.id);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (action === 'Checkout') {
      if (!selectedTeam.trim() || !currentUser.trim()) {
        alert('Please specify both the responsible team and the user in possession.');
        return;
      }
      if (quantity > availableQty) {
        alert(`Cannot checkout ${quantity} units. Only ${availableQty} units are currently available.`);
        return;
      }
      soundEffects.playSuccessChime();
      const responsiblePartyStr = `${selectedTeam.trim()} (${currentUser.trim()})`;
      onConfirmCheckout(
        item.id,
        quantity,
        responsiblePartyStr,
        item.assetType === 'Non-Consumable' ? expectedReturnDate : undefined,
        notes.trim(),
        selectedTeam.trim(),
        currentUser.trim()
      );
      onClose();
    } else {
      if (quantity > (item.checkedOutQuantity || 0)) {
        alert(`Cannot return ${quantity} units. Only ${item.checkedOutQuantity || 0} are currently marked as checked out.`);
        return;
      }
      soundEffects.playSuccessChime();
      onConfirmReturn(item.id, quantity, condition, notes.trim());
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4 animate-fadeIn">
      <div className="bg-white rounded-xl shadow-xl border border-slate-200 max-w-lg w-full p-6 space-y-5 max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#005f60]/10 text-[#005f60] flex items-center justify-center">
              <ArrowRightLeft className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-sm text-slate-900">Inventory Custody & Allocation</h3>
                <span className={`text-[10px] px-2 py-0.5 rounded font-bold uppercase tracking-wider ${
                  item.assetType === 'Consumable' ? 'bg-amber-100 text-amber-800' : 'bg-blue-100 text-blue-800'
                }`}>
                  {item.assetType}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 font-mono">{item.name} ({item.sku})</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1 rounded-md text-slate-400 hover:text-slate-700">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Consumable vs Non-Consumable Explanatory Badge */}
        {item.assetType === 'Consumable' ? (
          <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2.5">
            <PackageCheck className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <div>
              <span className="font-bold block">Consumable Item Rule:</span>
              <p className="text-[11px] text-amber-800 mt-0.5 leading-relaxed">
                Checking out will automatically reduce the available stock count from <strong>{availableQty}</strong> to <strong>{Math.max(0, availableQty - quantity)}</strong>.
              </p>
            </div>
          </div>
        ) : (
          <div className="p-3 rounded-lg bg-blue-50 border border-blue-200 text-xs text-blue-900 flex items-start gap-2.5">
            <Users className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
            <div>
              <span className="font-bold block">Reusable Non-Consumable Asset:</span>
              <p className="text-[11px] text-blue-800 mt-0.5 leading-relaxed">
                Tracks physical possession, updates <em>Last Checkout</em>, and logs borrower history.
              </p>
            </div>
          </div>
        )}

        {/* Action Toggle: Checkout vs Return */}
        <div className="grid grid-cols-2 gap-2 bg-slate-100 p-1 rounded-lg">
          <button
            type="button"
            onClick={() => {
              setAction('Checkout');
              setQuantity(1);
            }}
            disabled={availableQty === 0}
            className={`py-2 text-xs font-bold rounded-md transition-all ${
              action === 'Checkout'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900 disabled:opacity-40'
            }`}
          >
            Check Out ({availableQty} available)
          </button>

          <button
            type="button"
            onClick={() => {
              setAction('Return');
              setQuantity(Math.min(1, item.checkedOutQuantity || 1));
            }}
            disabled={(item.checkedOutQuantity || 0) === 0}
            className={`py-2 text-xs font-bold rounded-md transition-all ${
              action === 'Return'
                ? 'bg-white text-emerald-800 shadow-xs'
                : 'text-slate-600 hover:text-slate-900 disabled:opacity-40'
            }`}
          >
            Return Asset ({item.checkedOutQuantity || 0} checked out)
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          {action === 'Checkout' ? (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Quantity to Check Out *</label>
                  <input
                    type="number"
                    min="1"
                    max={availableQty}
                    required
                    value={quantity}
                    onChange={(e) => setQuantity(parseInt(e.target.value) || 1)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white font-bold text-slate-900 focus:outline-none focus:border-[#005f60]"
                  />
                  <span className="text-[10px] text-slate-500 mt-0.5 block">Available: {availableQty} units</span>
                </div>

                {item.assetType === 'Non-Consumable' ? (
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Expected Return Date</label>
                    <input
                      type="date"
                      value={expectedReturnDate}
                      onChange={(e) => setExpectedReturnDate(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-slate-800 focus:outline-none focus:border-[#005f60]"
                    />
                  </div>
                ) : (
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Usage Department</label>
                    <select
                      value={selectedTeam}
                      onChange={(e) => setSelectedTeam(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-slate-800 focus:outline-none focus:border-[#005f60]"
                    >
                      {DEFAULT_TEAMS.map(team => (
                        <option key={team} value={team}>{team}</option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Responsible Team *</label>
                  <select
                    value={selectedTeam}
                    onChange={(e) => setSelectedTeam(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-slate-800 focus:outline-none focus:border-[#005f60]"
                  >
                    {DEFAULT_TEAMS.map(team => (
                      <option key={team} value={team}>{team}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Current User / Custodian *</label>
                  <div className="relative">
                    <UserCheck className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      value={currentUser}
                      onChange={(e) => setCurrentUser(e.target.value)}
                      placeholder="e.g. Ahmad, Marcus..."
                      className="w-full pl-8 pr-3 py-2 rounded-lg border border-slate-200 bg-white text-slate-800 focus:outline-none focus:border-[#005f60]"
                    />
                  </div>
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Quantity to Return *</label>
                  <input
                    type="number"
                    min="1"
                    max={item.checkedOutQuantity || 1}
                    required
                    value={quantity}
                    onChange={(e) => setQuantity(parseInt(e.target.value) || 1)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white font-bold text-slate-900 focus:outline-none focus:border-[#005f60]"
                  />
                  <span className="text-[10px] text-slate-500 mt-0.5 block">Currently out: {item.checkedOutQuantity || 0}</span>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Returned Condition</label>
                  <select
                    value={condition}
                    onChange={(e) => setCondition(e.target.value as 'Good' | 'Damaged' | 'Needs Repair')}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white font-semibold text-slate-800 focus:outline-none focus:border-[#005f60]"
                  >
                    <option value="Good">Good Condition</option>
                    <option value="Damaged">Damaged</option>
                    <option value="Needs Repair">Needs Calibration / Repair</option>
                  </select>
                </div>
              </div>
            </>
          )}

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Activity / Custody Notes</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. PCB testing in Cleanroom B, hardware review, or condition remarks..."
              className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-slate-800 focus:outline-none focus:border-[#005f60]"
            />
          </div>

          <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-slate-600 hover:bg-slate-100 font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className={`px-5 py-2 rounded-lg font-bold text-white shadow-xs transition-all cursor-pointer ${
                action === 'Checkout'
                  ? 'bg-[#005f60] hover:bg-[#004a4b]'
                  : 'bg-emerald-600 hover:bg-emerald-700'
              }`}
            >
              Confirm {action}
            </button>
          </div>
        </form>

        {/* Item Activity Log */}
        {itemLogs.length > 0 && (
          <div className="pt-3 border-t border-slate-200 space-y-2">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
              Recent Custody Log for this Item
            </span>
            <div className="max-h-28 overflow-y-auto space-y-1 text-[11px]">
              {itemLogs.slice(0, 3).map((log) => (
                <div key={log.id} className="p-2 rounded bg-slate-50 border border-slate-200 flex justify-between items-center">
                  <div>
                    <span className={`font-bold mr-1.5 ${log.action === 'Checkout' ? 'text-amber-700' : 'text-emerald-700'}`}>
                      {log.action} ({log.quantity})
                    </span>
                    <span className="text-slate-600">{log.responsibleParty}</span>
                  </div>
                  <span className="text-slate-400 text-[10px]">
                    {new Date(log.timestamp).toLocaleDateString()}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
