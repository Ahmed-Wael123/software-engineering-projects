package tests;

import base.BaseTest;
import org.testng.Assert;
import org.testng.annotations.Test;
import pages.LoginPage;
import pages.MenuPage;

public class LoginTest extends BaseTest {

    @Test
    public void validCustomerLoginTest() {
        LoginPage loginPage = new LoginPage(driver, wait);
        loginPage.openLoginPage();
        loginPage.login("customer@foodhub.com", "customer123");

        MenuPage menuPage = new MenuPage(driver, wait);
        Assert.assertTrue(menuPage.isLogoutButtonDisplayed(), "Logout button should be visible after login");
        Assert.assertTrue(menuPage.getCurrentUrl().endsWith("#/"), "URL should end with #/ after login");
    }

    @Test
    public void invalidPasswordLoginTest() {
        LoginPage loginPage = new LoginPage(driver, wait);
        loginPage.openLoginPage();
        loginPage.login("customer@foodhub.com", "wrongpassword");

        Assert.assertTrue(loginPage.isLoginButtonDisplayed(), "User should remain on login page when password is invalid");
        Assert.assertFalse(driver.getCurrentUrl().endsWith("#/"), "URL should not redirect to home page on failed login");
    }

    @Test
    public void emptyCredentialsLoginTest() {
        LoginPage loginPage = new LoginPage(driver, wait);
        loginPage.openLoginPage();
        loginPage.login("", "");

        Assert.assertTrue(loginPage.isLoginButtonDisplayed(), "User should remain on login page when fields are empty");
    }

    @Test
    public void logoutAfterValidLoginTest() {
        LoginPage loginPage = new LoginPage(driver, wait);
        loginPage.openLoginPage();
        loginPage.login("customer@foodhub.com", "customer123");

        MenuPage menuPage = new MenuPage(driver, wait);
        Assert.assertTrue(menuPage.isLogoutButtonDisplayed(), "Logout button should appear before logging out");
        menuPage.logout();

        Assert.assertTrue(loginPage.isLoginButtonDisplayed(), "Login button should be visible after logout");
    }
}
