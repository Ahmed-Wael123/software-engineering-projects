package tests;

import base.BaseTest;
import org.testng.Assert;
import org.testng.annotations.Test;
import pages.CourierPage;
import pages.LoginPage;

public class CourierTest extends BaseTest {

    @Test
    public void courierStartAndCompleteDeliveryTest() {
        LoginPage loginPage = new LoginPage(driver, wait);
        loginPage.openLoginPage();
        loginPage.login("driver@foodhub.com", "driver123");

        CourierPage courierPage = new CourierPage(driver, wait);
        courierPage.openCourierOrders();
        courierPage.startDelivery();
        courierPage.markDelivered();

        Assert.assertTrue(courierPage.isStatusTextPresent("Delivered"));
    }
}
