package tests;

import base.BaseTest;
import org.testng.Assert;
import org.testng.annotations.Test;
import pages.CartPage;
import pages.LoginPage;
import pages.MenuPage;

public class CartTest extends BaseTest {

    @Test
    public void addFoodAndDrinkAndUpdateCartTest() {
        LoginPage loginPage = new LoginPage(driver, wait);
        loginPage.openLoginPage();
        loginPage.login("customer@foodhub.com", "customer123");

        MenuPage menuPage = new MenuPage(driver, wait);
        Assert.assertTrue(menuPage.isItemVisible("Classic Beef Burger"));
        menuPage.addItemByName("Classic Beef Burger");

        menuPage.selectCategory("Drinks");
        Assert.assertTrue(menuPage.isItemVisible("Soft Drink"));
        menuPage.addItemByName("Soft Drink");

        menuPage.openCart();

        CartPage cartPage = new CartPage(driver, wait);
        Assert.assertTrue(cartPage.isItemPresent("Classic Beef Burger"));
        Assert.assertTrue(cartPage.isItemPresent("Soft Drink"));

        cartPage.increaseQuantity("Classic Beef Burger");
        cartPage.decreaseQuantity("Soft Drink");
    }

    @Test
    public void filterAndSearchMenuTest() {
        LoginPage loginPage = new LoginPage(driver, wait);
        loginPage.openLoginPage();
        loginPage.login("customer@foodhub.com", "customer123");

        MenuPage menuPage = new MenuPage(driver, wait);
        menuPage.selectCategory("Pizza");
        Assert.assertTrue(menuPage.isItemVisible("Margherita Pizza"));

        menuPage.selectCategory("All");
        menuPage.searchDish("Shawarma");
        Assert.assertTrue(menuPage.isItemVisible("Beef Shawarma"));
    }
}
