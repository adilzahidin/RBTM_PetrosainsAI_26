import React, { useState, useMemo } from 'react';
import { 
  Plus, 
  Search, 
  Download, 
  Trash2, 
  Edit3, 
  MapPin, 
  Clock, 
  ArrowUpDown, 
  Package, 
  CheckCircle2, 
  AlertCircle,
  X,
  Image as ImageIcon
} from 'lucide-react';
import { InventoryItem, InventoryStatus, ItemCategory, UnitType, AssetType } from '../../types/inventory';
import { DEFAULT_TEAMS } from '../../services/storageService';
import { getProductThumbnail } from '../../services/imageService';
import { ItemImageGalleryModal } from './ItemImageGalleryModal';

interface InventoryViewProps {
  inventory: InventoryItem[];
  locations: string[];
  initialFilter?: { location?: string; status?: string };
  onAddItem: (item: Omit<InventoryItem, 'id'>) => void;
  onUpdateItem: (item: InventoryItem) => void;
  onDeleteItem: (id: string) => void;
  onOpenCheckout: (item: InventoryItem, action: 'Checkout' | 'Return') => void;
}

export const InventoryView: React.FC<InventoryViewProps> = ({
  inventory,
  locations,
  initialFilter,
  onAddItem,
  onUpdateItem,
  onDeleteItem,
  onOpenCheckout
}) => {
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [locationFilter, setLocationFilter] = useState<string>(initialFilter?.location || 'ALL');
  const [statusFilter, setStatusFilter] = useState<string>(initialFilter?.status || 'ALL');
  const [assetTypeFilter, setAssetTypeFilter] = useState<string>('ALL');
  const [teamFilter, setTeamFilter] = useState<string>('ALL');
  const [sortField, setSortField] = useState<'name' | 'quantity' | 'lastSeen' | 'location' | 'assetType' | 'team'>('name');
  const [sortAsc, setSortAsc] = useState<boolean>(true);

  // Modal states
  const [isAddModalOpen, setIsAddModalOpen] = useState<boolean>(false);
  const [editingItem, setEditingItem] = useState<InventoryItem | null>(null);
  const [previewImageItem, setPreviewImageItem] = useState<InventoryItem | null>(null);

  // Filtered & Sorted list
  const filteredItems = useMemo(() => {
    return inventory
      .filter((item) => {
        const query = searchTerm.toLowerCase();
        const matchesSearch =
          item.name.toLowerCase().includes(query) ||
          item.sku.toLowerCase().includes(query) ||
          item.rackShelf.toLowerCase().includes(query) ||
          (item.currentUser && item.currentUser.toLowerCase().includes(query)) ||
          (item.team && item.team.toLowerCase().includes(query)) ||
          (item.responsibleUserOrTeam && item.responsibleUserOrTeam.toLowerCase().includes(query));

        const matchesLocation = locationFilter === 'ALL' || item.location.toLowerCase() === locationFilter.toLowerCase();
        const matchesStatus = statusFilter === 'ALL' || item.status === statusFilter;
        const matchesAssetType = assetTypeFilter === 'ALL' || item.assetType === assetTypeFilter;
        const matchesTeam = teamFilter === 'ALL' || item.team === teamFilter;

        return matchesSearch && matchesLocation && matchesStatus && matchesAssetType && matchesTeam;
      })
      .sort((a, b) => {
        let valA: string | number = (a[sortField] as string | number) || '';
        let valB: string | number = (b[sortField] as string | number) || '';

        if (sortField === 'lastSeen') {
          valA = new Date(a.lastSeen || a.lastDetected).getTime();
          valB = new Date(b.lastSeen || b.lastDetected).getTime();
        }

        if (valA < valB) return sortAsc ? -1 : 1;
        if (valA > valB) return sortAsc ? 1 : -1;
        return 0;
      });
  }, [inventory, searchTerm, locationFilter, statusFilter, assetTypeFilter, teamFilter, sortField, sortAsc]);

  const handleToggleSort = (field: 'name' | 'quantity' | 'lastSeen' | 'location' | 'assetType' | 'team') => {
    if (sortField === field) {
      setSortAsc(!sortAsc);
    } else {
      setSortField(field);
      setSortAsc(true);
    }
  };

  const getStatusBadgeClass = (status: InventoryStatus) => {
    switch (status) {
      case 'Available':
        return 'bg-emerald-50 text-emerald-800 border-emerald-200';
      case 'Checked Out':
        return 'bg-amber-50 text-amber-800 border-amber-200';
      case 'Missing':
      case 'Lost':
        return 'bg-rose-50 text-rose-800 border-rose-200';
      case 'Damaged':
      case 'Under Maintenance':
        return 'bg-orange-50 text-orange-800 border-orange-200';
      case 'Disposed':
        return 'bg-slate-100 text-slate-700 border-slate-200';
      default:
        return 'bg-slate-100 text-slate-700 border-slate-200';
    }
  };

  const handleExportCSV = () => {
    const headers = [
      'Item Name',
      'SKU',
      'Asset Type',
      'Quantity',
      'Expected Quantity',
      'Checked Out Quantity',
      'Location',
      'Rack/Shelf',
      'Status',
      'User',
      'Team',
      'Last Checkout',
      'Last Seen'
    ];
    const rows = filteredItems.map(i => [
      `"${i.name.replace(/"/g, '""')}"`,
      i.sku,
      i.assetType,
      i.quantity,
      i.expectedQuantity,
      i.checkedOutQuantity || 0,
      `"${i.location}"`,
      `"${i.rackShelf}"`,
      i.status,
      `"${i.currentUser || ''}"`,
      `"${i.team || ''}"`,
      i.lastCheckout || '',
      i.lastSeen || i.lastDetected
    ]);

    const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `inventory_catalog_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="p-6 max-w-[1600px] mx-auto space-y-5 animate-fadeIn">
      {/* Header & Main Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">Inventory Catalog</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Centralized multi-zone enterprise asset register with real-time YOLO visual verification
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleExportCSV}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold border border-slate-200 shadow-2xs transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>

          <button
            id="btn-add-new-item"
            onClick={() => setIsAddModalOpen(true)}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#005f60] hover:bg-[#004a4b] text-white text-xs font-bold shadow-xs transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add Item</span>
          </button>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white rounded-xl p-3 border border-slate-200 shadow-2xs space-y-3">
        <div className="flex flex-col lg:flex-row items-center gap-2.5">
          {/* Search input */}
          <div className="relative flex-1 w-full">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              id="inventory-search-input"
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search by SKU, item, rack/shelf, user, or team..."
              className="w-full pl-8 pr-4 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:border-[#005f60] focus:bg-white transition-all"
            />
          </div>

          {/* Filters Row */}
          <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
            {/* Asset Type Filter */}
            <select
              id="filter-asset-type"
              value={assetTypeFilter}
              onChange={(e) => setAssetTypeFilter(e.target.value)}
              className="bg-slate-50 border border-slate-200 text-slate-700 text-xs font-semibold py-1.5 px-2.5 rounded-lg focus:outline-none cursor-pointer"
            >
              <option value="ALL">All Asset Types</option>
              <option value="Non-Consumable">Non-Consumable</option>
              <option value="Consumable">Consumable</option>
            </select>

            {/* Team Filter */}
            <select
              id="filter-team"
              value={teamFilter}
              onChange={(e) => setTeamFilter(e.target.value)}
              className="bg-slate-50 border border-slate-200 text-slate-700 text-xs font-semibold py-1.5 px-2.5 rounded-lg focus:outline-none cursor-pointer"
            >
              <option value="ALL">All Teams ({DEFAULT_TEAMS.length})</option>
              {DEFAULT_TEAMS.map((team) => (
                <option key={team} value={team}>{team}</option>
              ))}
            </select>

            {/* Location filter */}
            <select
              id="filter-location"
              value={locationFilter}
              onChange={(e) => setLocationFilter(e.target.value)}
              className="bg-slate-50 border border-slate-200 text-slate-700 text-xs font-semibold py-1.5 px-2.5 rounded-lg focus:outline-none cursor-pointer"
            >
              <option value="ALL">All Locations ({locations.length})</option>
              {locations.map((loc) => (
                <option key={loc} value={loc}>
                  {loc}
                </option>
              ))}
            </select>

            {/* Status filter */}
            <select
              id="filter-status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="bg-slate-50 border border-slate-200 text-slate-700 text-xs font-semibold py-1.5 px-2.5 rounded-lg focus:outline-none cursor-pointer"
            >
              <option value="ALL">All Statuses</option>
              <option value="Available">Available</option>
              <option value="Checked Out">Checked Out</option>
              <option value="Missing">Missing</option>
              <option value="Lost">Lost</option>
              <option value="Damaged">Damaged</option>
              <option value="Under Maintenance">Under Maintenance</option>
              <option value="Disposed">Disposed</option>
            </select>
          </div>
        </div>
      </div>

      {/* Main Inventory Data Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-[#f8fafc] text-slate-700 border-b border-slate-200 font-semibold select-none">
              <tr>
                {/* 1. Item */}
                <th className="py-3 px-3.5 cursor-pointer hover:bg-slate-100/70" onClick={() => handleToggleSort('name')}>
                  <div className="flex items-center gap-1">
                    <span>Item</span>
                    <ArrowUpDown className="w-3 h-3 text-slate-400" />
                  </div>
                </th>

                {/* 2. Asset Type */}
                <th className="py-3 px-3 cursor-pointer hover:bg-slate-100/70" onClick={() => handleToggleSort('assetType')}>
                  <div className="flex items-center gap-1">
                    <span>Asset Type</span>
                    <ArrowUpDown className="w-3 h-3 text-slate-400" />
                  </div>
                </th>

                {/* 3. Quantity */}
                <th className="py-3 px-3 cursor-pointer hover:bg-slate-100/70" onClick={() => handleToggleSort('quantity')}>
                  <div className="flex items-center gap-1">
                    <span>Quantity</span>
                    <ArrowUpDown className="w-3 h-3 text-slate-400" />
                  </div>
                </th>

                {/* 4. Location */}
                <th className="py-3 px-3 cursor-pointer hover:bg-slate-100/70" onClick={() => handleToggleSort('location')}>
                  <div className="flex items-center gap-1">
                    <span>Location</span>
                    <ArrowUpDown className="w-3 h-3 text-slate-400" />
                  </div>
                </th>

                {/* 5. Rack/Shelf */}
                <th className="py-3 px-3">Rack/Shelf</th>

                {/* 6. Status */}
                <th className="py-3 px-3">Status</th>

                {/* 7. User */}
                <th className="py-3 px-3">User</th>

                {/* 8. Team */}
                <th className="py-3 px-3 cursor-pointer hover:bg-slate-100/70" onClick={() => handleToggleSort('team')}>
                  <div className="flex items-center gap-1">
                    <span>Team</span>
                    <ArrowUpDown className="w-3 h-3 text-slate-400" />
                  </div>
                </th>

                {/* 9. Checked Out */}
                <th className="py-3 px-3">Checked Out</th>

                {/* 10. Last Seen */}
                <th className="py-3 px-3 cursor-pointer hover:bg-slate-100/70" onClick={() => handleToggleSort('lastSeen')}>
                  <div className="flex items-center gap-1">
                    <span>Last Seen</span>
                    <ArrowUpDown className="w-3 h-3 text-slate-400" />
                  </div>
                </th>

                {/* Actions */}
                <th className="py-3 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {filteredItems.length === 0 ? (
                <tr>
                  <td colSpan={11} className="py-12 text-center text-slate-400">
                    <Package className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                    <p className="font-semibold text-slate-600 text-xs">No matching inventory items found</p>
                    <p className="text-[11px] text-slate-400">Try adjusting your search criteria or add a new item.</p>
                  </td>
                </tr>
              ) : (
                filteredItems.map((item) => {
                  const isLow = item.minThreshold !== undefined && item.quantity <= item.minThreshold;
                  const lastSeenDate = item.lastSeen || item.lastDetected;

                  return (
                    <tr key={item.id} className="hover:bg-slate-50 transition-colors group">
                      {/* 1. Item (Image Thumbnail, Name, SKU, Category) */}
                      <td className="py-2.5 px-3.5">
                        <div className="flex items-center gap-3">
                          {/* Interactive Product Thumbnail */}
                          <div 
                            onClick={() => setPreviewImageItem(item)}
                            className="relative w-10 h-10 rounded-lg bg-slate-100 border border-slate-200 overflow-hidden shrink-0 cursor-pointer group/thumb hover:border-[#005f60] transition-all shadow-2xs"
                            title="Click to view verified product images"
                          >
                            <img
                              src={getProductThumbnail(item.sku, item.category)}
                              alt={item.name}
                              className="w-full h-full object-cover group-hover/thumb:scale-110 transition-transform"
                              onError={(e) => {
                                (e.target as HTMLImageElement).src = getProductThumbnail('C006');
                              }}
                            />
                            <div className="absolute inset-0 bg-slate-950/20 opacity-0 group-hover/thumb:opacity-100 flex items-center justify-center transition-opacity">
                              <ImageIcon className="w-3.5 h-3.5 text-white drop-shadow" />
                            </div>
                          </div>

                          <div className="min-w-0">
                            <div 
                              onClick={() => setPreviewImageItem(item)}
                              className="font-semibold text-slate-900 text-xs leading-tight hover:text-[#005f60] cursor-pointer transition-colors"
                            >
                              {item.name}
                            </div>
                            <div className="text-[11px] font-mono text-slate-400 flex items-center gap-1.5 mt-0.5">
                              <span>{item.sku}</span>
                              <span className="text-slate-300">•</span>
                              <span className="text-slate-500 font-sans">{item.category}</span>
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* 2. Asset Type */}
                      <td className="py-2.5 px-3">
                        <span className="text-slate-700 text-xs font-medium">
                          {item.assetType}
                        </span>
                      </td>

                      {/* 3. Quantity */}
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <div className="flex items-baseline gap-1">
                          <span className="font-bold text-slate-900 text-xs">{item.quantity}</span>
                          <span className="text-slate-500 text-[10px]">
                            {item.unitType}{item.quantity > 1 ? 's' : ''}
                          </span>
                        </div>
                        {isLow && (
                          <span className="text-[10px] text-rose-600 font-semibold block">
                            Low Stock (≤{item.minThreshold})
                          </span>
                        )}
                      </td>

                      {/* 4. Location */}
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <div className="flex items-center gap-1 font-medium text-slate-800">
                          <MapPin className="w-3 h-3 text-[#005f60] shrink-0" />
                          <span>{item.location}</span>
                        </div>
                      </td>

                      {/* 5. Rack/Shelf */}
                      <td className="py-2.5 px-3 text-slate-600 whitespace-nowrap">
                        {item.rackShelf}
                      </td>

                      {/* 6. Status */}
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold border ${getStatusBadgeClass(item.status)}`}>
                          {item.status}
                        </span>
                      </td>

                      {/* 7. User */}
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        {item.currentUser ? (
                          <span className="text-slate-800 font-medium text-xs">{item.currentUser}</span>
                        ) : (
                          <span className="text-slate-400 text-[11px]">—</span>
                        )}
                      </td>

                      {/* 8. Team */}
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        {item.team ? (
                          <span className="text-slate-700 text-xs">{item.team}</span>
                        ) : (
                          <span className="text-slate-400 text-[11px]">—</span>
                        )}
                      </td>

                      {/* 9. Checked Out */}
                      <td className="py-2.5 px-3 whitespace-nowrap text-slate-600">
                        {item.lastCheckout ? (
                          <div>
                            <div className="text-[11px] font-medium text-slate-800">
                              {new Date(item.lastCheckout).toLocaleDateString([], { month: 'short', day: 'numeric' })}
                            </div>
                            <span className="text-[10px] text-slate-400">
                              {new Date(item.lastCheckout).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </span>
                          </div>
                        ) : (item.checkedOutQuantity && item.checkedOutQuantity > 0) ? (
                          <span className="text-amber-800 font-semibold text-[11px]">
                            {item.checkedOutQuantity} units
                          </span>
                        ) : (
                          <span className="text-slate-400 text-[11px]">—</span>
                        )}
                      </td>

                      {/* 10. Last Seen */}
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <div className="flex items-center gap-1 text-slate-800 font-medium">
                          <Clock className="w-3 h-3 text-slate-400 shrink-0" />
                          <span>
                            {new Date(lastSeenDate).toLocaleDateString([], { month: 'short', day: 'numeric' })}
                          </span>
                        </div>
                        <span className="text-[10px] text-slate-400 block ml-4">
                          {new Date(lastSeenDate).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </td>

                      {/* Actions */}
                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1">
                          {/* Checkout / Return button */}
                          {item.quantity > 0 && (
                            <button
                              onClick={() => onOpenCheckout(item, 'Checkout')}
                              className="px-2 py-1 bg-slate-100 hover:bg-[#005f60] hover:text-white text-slate-700 rounded text-[11px] font-semibold transition-colors cursor-pointer"
                              title="Checkout or allocate asset"
                            >
                              Checkout
                            </button>
                          )}
                          {(item.checkedOutQuantity || 0) > 0 && (
                            <button
                              onClick={() => onOpenCheckout(item, 'Return')}
                              className="px-2 py-1 bg-emerald-50 hover:bg-emerald-600 hover:text-white text-emerald-800 rounded text-[11px] font-semibold border border-emerald-200 transition-colors cursor-pointer"
                              title="Return asset"
                            >
                              Return
                            </button>
                          )}

                          {/* Edit Item */}
                          <button
                            onClick={() => setEditingItem(item)}
                            className="p-1 text-slate-400 hover:text-[#005f60] hover:bg-slate-100 rounded transition-colors cursor-pointer"
                            title="Edit Item details"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>

                          {/* Delete Item */}
                          <button
                            onClick={() => {
                              if (confirm(`Are you sure you want to delete ${item.name}?`)) {
                                onDeleteItem(item.id);
                              }
                            }}
                            className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded transition-colors cursor-pointer"
                            title="Delete item"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal: Add New Item */}
      {isAddModalOpen && (
        <ItemFormModal
          title="Add New Inventory Item"
          locations={locations}
          onClose={() => setIsAddModalOpen(false)}
          onSubmit={(data) => {
            onAddItem({
              ...data,
              lastSeen: new Date().toISOString(),
              lastDetected: new Date().toISOString(),
              lastSeenLocation: data.location,
              checkedOutQuantity: 0,
            });
            setIsAddModalOpen(false);
          }}
        />
      )}

      {/* Modal: Edit Item */}
      {editingItem && (
        <ItemFormModal
          title={`Edit ${editingItem.name}`}
          initialData={editingItem}
          locations={locations}
          onClose={() => setEditingItem(null)}
          onSubmit={(data) => {
            onUpdateItem({
              ...editingItem,
              ...data,
            });
            setEditingItem(null);
          }}
        />
      )}

      {/* Modal: Item Verified Image Gallery / Viewer */}
      {previewImageItem && (
        <ItemImageGalleryModal
          item={previewImageItem}
          onClose={() => setPreviewImageItem(null)}
        />
      )}
    </div>
  );
};

// -----------------------------------------------------------------------------------------
// Subcomponent: Add / Edit Item Form Modal
// -----------------------------------------------------------------------------------------
interface ItemFormModalProps {
  title: string;
  initialData?: Partial<InventoryItem>;
  locations: string[];
  onClose: () => void;
  onSubmit: (data: {
    name: string;
    sku: string;
    category: ItemCategory;
    assetType: AssetType;
    quantity: number;
    expectedQuantity: number;
    unitType: UnitType;
    location: string;
    rackShelf: string;
    status: InventoryStatus;
    currentUser?: string;
    team?: string;
    minThreshold?: number;
    notes?: string;
    lastCheckout?: string;
  }) => void;
}

const ItemFormModal: React.FC<ItemFormModalProps> = ({
  title,
  initialData,
  locations,
  onClose,
  onSubmit
}) => {
  const [name, setName] = useState<string>(initialData?.name || '');
  const [sku, setSku] = useState<string>(initialData?.sku || `SKU-${Math.floor(Math.random() * 9000 + 1000)}`);
  const [category, setCategory] = useState<ItemCategory>(initialData?.category || 'IT Equipment');
  const [assetType, setAssetType] = useState<AssetType>(initialData?.assetType || 'Non-Consumable');
  const [quantity, setQuantity] = useState<number>(initialData?.quantity ?? 1);
  const [expectedQuantity, setExpectedQuantity] = useState<number>(initialData?.expectedQuantity ?? initialData?.quantity ?? 1);
  const [unitType, setUnitType] = useState<UnitType>(initialData?.unitType || 'individual');
  const [location, setLocation] = useState<string>(initialData?.location || locations[0] || 'Room A');
  const [rackShelf, setRackShelf] = useState<string>(initialData?.rackShelf || 'Rack 1 - Shelf A');
  const [status, setStatus] = useState<InventoryStatus>(initialData?.status || 'Available');
  const [currentUser, setCurrentUser] = useState<string>(initialData?.currentUser || 'Ahmad');
  const [team, setTeam] = useState<string>(initialData?.team || DEFAULT_TEAMS[0]);
  const [minThreshold, setMinThreshold] = useState<number>(initialData?.minThreshold ?? 2);
  const [notes, setNotes] = useState<string>(initialData?.notes || '');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      alert('Please enter an item name');
      return;
    }
    onSubmit({
      name: name.trim(),
      sku: sku.trim(),
      category,
      assetType,
      quantity,
      expectedQuantity,
      unitType,
      location,
      rackShelf: rackShelf.trim(),
      status,
      currentUser: currentUser.trim() || undefined,
      team: team.trim() || undefined,
      minThreshold,
      notes: notes.trim() || undefined,
      lastCheckout: initialData?.lastCheckout,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4 animate-fadeIn">
      <div className="bg-white rounded-xl shadow-xl border border-slate-200 max-w-xl w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <h3 className="font-bold text-sm text-slate-900">{title}</h3>
          <button onClick={onClose} className="p-1 rounded-md text-slate-400 hover:text-slate-700">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
          {/* Row 1: Name & SKU */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Item Name *</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Laptop (Dell XPS 15)"
                className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white focus:bg-white focus:outline-none focus:border-[#005f60]"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">SKU / Serial No.</label>
              <input
                type="text"
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white font-mono text-slate-800 focus:outline-none focus:border-[#005f60]"
              />
            </div>
          </div>

          {/* Row 2: Asset Type & Category & Unit */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Asset Type *</label>
              <select
                value={assetType}
                onChange={(e) => setAssetType(e.target.value as AssetType)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-slate-800 font-semibold focus:outline-none focus:border-[#005f60]"
              >
                <option value="Non-Consumable">Non-Consumable (Reusable)</option>
                <option value="Consumable">Consumable (Depleting)</option>
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ItemCategory)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-slate-800 focus:outline-none focus:border-[#005f60]"
              >
                <option value="IT Equipment">IT Equipment</option>
                <option value="Office Furniture">Office Furniture</option>
                <option value="Lab Gear">Lab Gear</option>
                <option value="Tools & Hardware">Tools & Hardware</option>
                <option value="Electronics">Electronics</option>
                <option value="Stationery">Stationery</option>
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Packaging Unit</label>
              <select
                value={unitType}
                onChange={(e) => setUnitType(e.target.value as UnitType)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-slate-800 focus:outline-none focus:border-[#005f60]"
              >
                <option value="individual">Individual</option>
                <option value="pack">Pack</option>
                <option value="box">Box</option>
                <option value="set">Set</option>
                <option value="roll">Roll</option>
              </select>
            </div>
          </div>

          {/* Row 3: Quantities */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Current Count</label>
              <input
                type="number"
                min="0"
                value={quantity}
                onChange={(e) => setQuantity(parseInt(e.target.value) || 0)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-[#005f60]"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Expected Count</label>
              <input
                type="number"
                min="0"
                value={expectedQuantity}
                onChange={(e) => setExpectedQuantity(parseInt(e.target.value) || 0)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-[#005f60]"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Min Threshold</label>
              <input
                type="number"
                min="0"
                value={minThreshold}
                onChange={(e) => setMinThreshold(parseInt(e.target.value) || 0)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-[#005f60]"
              />
            </div>
          </div>

          {/* Row 4: Location & Rack */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Location Zone</label>
              <select
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-slate-800 focus:outline-none focus:border-[#005f60]"
              >
                {locations.map((loc) => (
                  <option key={loc} value={loc}>{loc}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Rack / Shelf</label>
              <input
                type="text"
                value={rackShelf}
                onChange={(e) => setRackShelf(e.target.value)}
                placeholder="e.g. Rack 2 - Shelf B"
                className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-[#005f60]"
              />
            </div>
          </div>

          {/* Row 5: User & Team & Status */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Assigned User</label>
              <input
                type="text"
                value={currentUser}
                onChange={(e) => setCurrentUser(e.target.value)}
                placeholder="e.g. Ahmad"
                className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-[#005f60]"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Responsible Team</label>
              <select
                value={team}
                onChange={(e) => setTeam(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-slate-800 focus:outline-none focus:border-[#005f60]"
              >
                {DEFAULT_TEAMS.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as InventoryStatus)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-slate-800 focus:outline-none focus:border-[#005f60]"
              >
                <option value="Available">Available</option>
                <option value="Checked Out">Checked Out</option>
                <option value="Missing">Missing</option>
                <option value="Lost">Lost</option>
                <option value="Damaged">Damaged</option>
                <option value="Under Maintenance">Under Maintenance</option>
                <option value="Disposed">Disposed</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Notes / Description</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Additional specification, serial numbers, or condition notes..."
              className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-[#005f60]"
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
              className="px-5 py-2 rounded-lg bg-[#005f60] hover:bg-[#004a4b] text-white font-bold shadow-xs cursor-pointer"
            >
              Save Item
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
