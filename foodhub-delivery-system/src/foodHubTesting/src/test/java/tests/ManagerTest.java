package tests;

import base.BaseTest;
import org.testng.Assert;
import org.testng.annotations.Test;
import pages.CartPage;
import pages.LoginPage;
import pages.ManagerPage;
import pages.MenuPage;

public class ManagerTest extends BaseTest {

    @Test
    public void managerAcceptAndAssignOrderTest() {
        LoginPage loginPage = new LoginPage(driver, wait);
        loginPage.openLoginPage();
        loginPage.login("manager@foodhub.com", "manager123");

        ManagerPage managerPage = new ManagerPage(driver, wait);
        managerPage.openManagerOrders();
        managerPage.acceptFirstPendingOrder();
        managerPage.assignFirstAcceptedOrderToDriver();

        Assert.assertTrue(managerPage.isStatusTextPresent("Accepted"));
    }

    @Test
    public void managerRejectOrderTest() {
        LoginPage loginPage = new LoginPage(driver, wait);
        loginPage.openLoginPage();
        loginPage.login("customer@foodhub.com", "customer123");

        MenuPage menuPage = new MenuPage(driver, wait);
        menuPage.addItemByName("Classic Beef Burger");
        menuPage.openCart();

        CartPage cartPage = new CartPage(driver, wait);
        cartPage.placeOrder("12 Tahrir St, Cairo", "cash");

        menuPage.logout();
        loginPage.login("manager@foodhub.com", "manager123");

        ManagerPage managerPage = new ManagerPage(driver, wait);
        managerPage.openManagerOrders();
        managerPage.rejectFirstPendingOrder();

        Assert.assertTrue(managerPage.isStatusTextPresent("Rejected"));
    }
}
