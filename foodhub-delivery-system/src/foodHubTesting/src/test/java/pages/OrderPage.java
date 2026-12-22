package pages;

import org.openqa.selenium.By;
import org.openqa.selenium.WebDriver;
import org.openqa.selenium.support.ui.ExpectedConditions;
import org.openqa.selenium.support.ui.WebDriverWait;

public class OrderPage {
    private WebDriver driver;
    private WebDriverWait wait;

    private By receiptHeading = By.xpath("//h2[contains(.,'Order placed')]");
    private By trackOrderLink = By.cssSelector("a[href='#/orders']");

    private static final int STEP_DELAY_MS = 500;

    public OrderPage(WebDriver driver, WebDriverWait wait) {
        this.driver = driver;
        this.wait = wait;
    }

    private void pause() {
        try {
            Thread.sleep(STEP_DELAY_MS);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
    }

    public boolean isOrderConfirmed() {
        return wait.until(ExpectedConditions.visibilityOfElementLocated(receiptHeading)).isDisplayed();
    }

    public void goToMyOrders() {
        wait.until(ExpectedConditions.elementToBeClickable(trackOrderLink)).click();
        pause();
    }

    public void cancelOrderById(String orderId) {
        By cancelBtn = By.cssSelector("button.cancel[data-id='" + orderId + "']");
        wait.until(ExpectedConditions.elementToBeClickable(cancelBtn)).click();
        pause();
    }
}
