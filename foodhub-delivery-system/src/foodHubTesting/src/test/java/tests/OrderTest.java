package tests;

import base.BaseTest;
import org.testng.Assert;
import org.testng.annotations.Test;
import pages.CartPage;
import pages.LoginPage;
import pages.MenuPage;
import pages.OrderPage;

public class OrderTest extends BaseTest {

    @Test
    public void placeOrderWithCouponTest() {
        LoginPage loginPage = new LoginPage(driver, wait);
        loginPage.openLoginPage();
        loginPage.login("customer@foodhub.com", "customer123");

        MenuPage menuPage = new MenuPage(driver, wait);
        menuPage.addItemByName("Classic Beef Burger");
        menuPage.addItemByName("Soft Drink");
        menuPage.openCart();

        CartPage cartPage = new CartPage(driver, wait);
        cartPage.applyCoupon("WELCOME10");
        cartPage.placeOrder("12 Tahrir St, Cairo", "cash");

        OrderPage orderPage = new OrderPage(driver, wait);
        Assert.assertTrue(orderPage.isOrderConfirmed());
    }
}
