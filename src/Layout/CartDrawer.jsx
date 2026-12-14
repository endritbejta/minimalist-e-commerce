import { useId, useRef } from "react";
import { createPortal } from "react-dom";
import { useCart } from "../context/CartContext";
import { getRecommendations } from "../lib/catalog";
import useDialog from "../hooks/useDialog";
import useScrollLock from "../hooks/useScrollLock";
import CartDrawerFooter from "../components/Cart/CartDrawerFooter";
import CartDrawerHeader from "../components/Cart/CartDrawerHeader";
import CartEmptyState from "../components/Cart/CartEmptyState";
import CartItemsList from "../components/Cart/CartItemsList";
import CartRecommendations from "../components/Cart/CartRecommendations";

/**
 * CartDrawer Component
 * A slide-out panel that manages the visibility and content of the shopping cart.
 * Stays mounted so it can animate in and out; `inert` keeps it out of the tab
 * order and the accessibility tree while it is off-screen.
 */
function CartDrawer() {
    const { isOpen, closeCart, items, cartTotal, discount, orderTotal, removeFromCart } = useCart();
    const drawerRef = useRef(null);
    const titleId = useId();

    const recommendations = getRecommendations(items);

    useScrollLock(isOpen);
    useDialog({ isOpen, onClose: closeCart, containerRef: drawerRef });

    // Render in a portal so the drawer can sit above any open modal.
    return createPortal(
        <>
            {/* Backdrop */}
            <div
                className={`fixed inset-0 bg-black/40 md:backdrop-blur-sm z-cart-backdrop transition-opacity ease-out ${
                    isOpen ? 'opacity-100 duration-overlay-in' : 'opacity-0 pointer-events-none duration-overlay-out'
                }`}
                onClick={closeCart}
                aria-hidden="true"
            />

            {/* Drawer */}
            <div
                ref={drawerRef}
                role="dialog"
                aria-modal="true"
                aria-labelledby={titleId}
                inert={!isOpen}
                className={`fixed right-0 top-0 w-full max-w-md h-full bg-white z-cart shadow-2xl transition-transform ease-out-quart ${
                    isOpen ? 'duration-overlay-in translate-x-0' : 'duration-overlay-out translate-x-full'
                }`}
            >
                <div className="flex flex-col h-full">
                    <CartDrawerHeader onClose={closeCart} titleId={titleId} />

                    {/* Only the lines scroll. The suggestions and the totals
                        stay put beneath them, so both are reachable however
                        long the cart gets. min-h-0 lets this actually shrink
                        inside the flex column rather than pushing them off. */}
                    <div className="flex-1 min-h-0 overflow-y-auto px-4 py-1">
                        {items.length === 0 ? (
                            <CartEmptyState onClose={closeCart} />
                        ) : (
                            <CartItemsList items={items} onRemoveItem={removeFromCart} />
                        )}
                    </div>

                    {items.length > 0 && (
                        <>
                            <CartRecommendations products={recommendations} />
                            <CartDrawerFooter
                                cartTotal={cartTotal}
                                discount={discount}
                                orderTotal={orderTotal}
                                onCheckout={closeCart}
                            />
                        </>
                    )}
                </div>
            </div>
        </>,
        document.body
    );
}

export default CartDrawer;
